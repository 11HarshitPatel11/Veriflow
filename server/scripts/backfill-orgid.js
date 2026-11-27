const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Message = require('../src/modules/communication/channels/message.model');
const Channel = require('../src/modules/communication/channels/channel.model');
const DirectMessage = require('../src/modules/communication/dm/directMessage.model');
const Conversation = require('../src/modules/communication/dm/conversation.model');
const logger = require('../src/utils/logger');

const backfill = async () => {
    try {
        const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/orbit';
        await mongoose.connect(mongoUri);
        logger.info('Connected to MongoDB for backfill.');

        // 1. Backfill Channel Messages
        const unassignedMessages = await Message.find({ orgId: { $exists: false } });
        let channelUpdated = 0;
        for (const msg of unassignedMessages) {
            const channel = await Channel.findById(msg.channelId);
            if (channel && channel.orgId) {
                msg.orgId = channel.orgId;
                await msg.save();
                channelUpdated++;
            }
        }
        logger.info(`Backfilled orgId on ${channelUpdated} channel messages.`);

        // 2. Backfill Direct Messages
        const unassignedDMs = await DirectMessage.find({ orgId: { $exists: false } });
        let dmUpdated = 0;
        for (const dm of unassignedDMs) {
            const conversation = await Conversation.findById(dm.conversationId);
            if (conversation && conversation.orgId) {
                dm.orgId = conversation.orgId;
                await dm.save();
                dmUpdated++;
            }
        }
        logger.info(`Backfilled orgId on ${dmUpdated} direct messages.`);

        logger.info('Backfill migration completed successfully.');
        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        logger.error(`Backfill failed: ${error.message}`);
        process.exit(1);
    }
};

if (require.main === module) {
    backfill();
}

module.exports = backfill;
