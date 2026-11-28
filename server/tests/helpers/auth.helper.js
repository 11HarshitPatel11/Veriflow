const jwt = require('jsonwebtoken');
const Organization = require('../../src/modules/organization/organization.model');
const User = require('../../src/modules/auth/user.model');

const createOrg = async (name = 'Test Org') => {
    return await Organization.create({ name });
};

const createUser = async ({
    name = 'Test User',
    email = 'user@test.com',
    password = 'Password123!',
    orgId = null,
    role = 'EMPLOYEE',
    emailVerifiedAt = new Date()
} = {}) => {
    return await User.create({
        name,
        email,
        password,
        emailVerifiedAt,
        organizations: orgId ? [{ orgId, role }] : []
    });
};

const createToken = (userId) => {
    return jwt.sign({ id: userId }, process.env.JWT_SECRET || 'supersecretkey123', {
        expiresIn: '7d'
    });
};

const setupTestContext = async (suffix = '1') => {
    const org = await createOrg(`Acme Corp ${suffix}`);
    const admin = await createUser({
        name: `Admin ${suffix}`,
        email: `admin${suffix}@test.com`,
        orgId: org._id,
        role: 'ADMIN'
    });
    const user = await createUser({
        name: `Employee ${suffix}`,
        email: `employee${suffix}@test.com`,
        orgId: org._id,
        role: 'EMPLOYEE'
    });

    const adminToken = createToken(admin._id);
    const userToken = createToken(user._id);

    return {
        org,
        admin,
        adminToken,
        adminHeaders: {
            Authorization: `Bearer ${adminToken}`,
            'x-org-id': org._id.toString()
        },
        user,
        userToken,
        userHeaders: {
            Authorization: `Bearer ${userToken}`,
            'x-org-id': org._id.toString()
        }
    };
};

module.exports = {
    createOrg,
    createUser,
    createToken,
    setupTestContext
};
