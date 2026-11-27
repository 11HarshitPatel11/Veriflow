const http = require('http');
const ioClient = require('socket.io-client');
const app = require('../src/app');
const { initSocket } = require('../src/socket');
const { connectDB, clearDB, closeDB, setupTestContext, createOrg, createUser, createToken } = require('./helpers');
const Channel = require('../src/modules/communication/channels/channel.model');
const Message = require('../src/modules/communication/channels/message.model');

describe('STEP 8: Socket Hardening & WebSocket Authorization', () => {
    let server;
    let port;
    let ctxA;
    let orgB;
    let userB;
    let tokenB;
    let channelOrgB;

    beforeAll(async () => {
        await connectDB();
        server = http.createServer(app);
        initSocket(server);
        await new Promise((resolve) => {
            server.listen(0, () => {
                port = server.address().port;
                resolve();
            });
        });
    });

    beforeEach(async () => {
        await clearDB();
        ctxA = await setupTestContext('OrgA');

        orgB = await createOrg('OrgB');
        userB = await createUser({
            name: 'User B',
            email: 'userb@test.com',
            orgId: orgB._id,
            role: 'EMPLOYEE'
        });
        tokenB = createToken(userB._id);

        channelOrgB = await Channel.create({
            name: 'general-b',
            orgId: orgB._id,
            type: 'public',
            createdBy: userB._id,
            members: [userB._id]
        });
    });

    afterAll(async () => {
        await new Promise((resolve) => server.close(resolve));
        await closeDB();
    });

    it('rejects connection without token with Authentication error', (done) => {
        const client = ioClient(`http://localhost:${port}`, {
            auth: {},
            transports: ['websocket'],
            reconnection: false
        });

        client.on('connect_error', (err) => {
            expect(err.message).toMatch(/authentication error/i);
            client.disconnect();
            done();
        });

        client.on('connect', () => {
            client.disconnect();
            done(new Error('Should not have connected without token'));
        });
    });

    it('prevents user of Org A from joining channel belonging to Org B', (done) => {
        const clientA = ioClient(`http://localhost:${port}`, {
            auth: { token: ctxA.userToken },
            transports: ['websocket'],
            reconnection: false
        });

        clientA.on('connect', () => {
            // Attempt to join Org B's channel
            clientA.emit('join_channel', channelOrgB._id.toString());
        });

        clientA.on('error', (err) => {
            expect(err.message).toMatch(/not found|cross-tenant|access denied/i);
            clientA.disconnect();
            done();
        });
    });

    it('rejects send_message event with missing content or invalid payload via Zod validation', (done) => {
        const clientA = ioClient(`http://localhost:${port}`, {
            auth: { token: ctxA.userToken },
            transports: ['websocket'],
            reconnection: false
        });

        clientA.on('connect', () => {
            clientA.emit('send_message', {
                channelId: 'not-valid-id'
                // missing content
            });
        });

        clientA.on('error', (err) => {
            expect(err.message).toMatch(/validation failed/i);
            clientA.disconnect();
            done();
        });
    });

    it('persists message to DB with orgId and broadcasts when valid send_message is received', async () => {
        const channelA = await Channel.create({
            name: 'general-a',
            orgId: ctxA.org._id,
            type: 'public',
            createdBy: ctxA.user._id,
            members: [ctxA.user._id]
        });

        const clientA = ioClient(`http://localhost:${port}`, {
            auth: { token: ctxA.userToken },
            transports: ['websocket'],
            reconnection: false
        });

        await new Promise((resolve) => clientA.on('connect', resolve));

        // Join channel
        clientA.emit('join_channel', channelA._id.toString());
        await new Promise((r) => setTimeout(r, 200));

        // Send valid message
        const messageReceivedPromise = new Promise((resolve) => {
            clientA.on('new_channel_message', (msg) => {
                resolve(msg);
            });
        });

        clientA.emit('send_message', {
            channelId: channelA._id.toString(),
            content: 'Hello everyone in Org A!'
        });

        const receivedMsg = await messageReceivedPromise;
        expect(receivedMsg.content).toBe('Hello everyone in Org A!');

        // Verify persisted in DB with orgId
        const dbMsg = await Message.findOne({ channelId: channelA._id });
        expect(dbMsg).not.toBeNull();
        expect(dbMsg.orgId.toString()).toBe(ctxA.org._id.toString());
        expect(dbMsg.content).toBe('Hello everyone in Org A!');

        clientA.disconnect();
    });

    it('SEC-06: automatically joins org_<realId> room for every organization in user.organizations and never org_undefined', async () => {
        const org1 = await createOrg('Multi-Tenant Org 1');
        const org2 = await createOrg('Multi-Tenant Org 2');
        const foreignOrg = await createOrg('Unjoined Foreign Org');

        const multiOrgUser = await createUser({
            name: 'Multi Org User',
            email: 'multiorg@test.com',
            orgId: org1._id,
            role: 'ADMIN'
        });

        // Add second organization to user
        multiOrgUser.organizations.push({
            orgId: org2._id,
            role: 'MEMBER'
        });
        await multiOrgUser.save();

        const token = createToken(multiOrgUser._id);

        const client = ioClient(`http://localhost:${port}`, {
            auth: { token },
            transports: ['websocket'],
            reconnection: false
        });

        await new Promise((resolve) => client.on('connect', resolve));

        const io = require('../src/socket').getIo();
        const serverSocket = io.sockets.sockets.get(client.id);
        expect(serverSocket).toBeDefined();

        const rooms = Array.from(serverSocket.rooms);

        // Asserts rooms are org_<realId> for every membership
        expect(rooms).toContain(`org_${org1._id.toString()}`);
        expect(rooms).toContain(`org_${org2._id.toString()}`);
        expect(rooms).toContain(`user_${multiOrgUser._id.toString()}`);

        // Asserts SEC-06 fix: no org_undefined room and no foreign org room
        expect(rooms).not.toContain('org_undefined');
        expect(rooms).not.toContain(`org_${foreignOrg._id.toString()}`);

        client.disconnect();
    });
});
