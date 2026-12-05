const fs = require('fs');
const path = require('path');
const logger = require('../../utils/logger');

let cachedDispatcher = null;
const getDispatcher = () => {
    if (!cachedDispatcher) {
        const siblingPath = path.join(__dirname, 'smartDispatcher.service.js');
        const distPath = path.resolve(__dirname, '../../../dist/modules/notification/smartDispatcher.service.js');
        cachedDispatcher = require(fs.existsSync(siblingPath) ? siblingPath : distPath);
    }
    return cachedDispatcher;
};

const dispatchNotification = async (payload, opts) => {
    return getDispatcher().dispatchNotification(payload, opts);
};

const notifyRole = async (
    orgId,
    role,
    message,
    link,
    type = 'INFO',
    workflow = null,
    level = null,
    priority = 'normal',
    batchKey = null,
    batchLabel = null
) => {
    try {
        await getDispatcher().dispatchToRole({
            orgId: orgId.toString(),
            role,
            message,
            link,
            type,
            workflow,
            level,
            priority,
            batchKey,
            batchLabel,
        });
    } catch (err) {
        logger.error(`Notification Error in notifyRole: ${err.message}`);
    }
};

const notifyUser = async (
    userId,
    orgId,
    message,
    link,
    type = 'INFO',
    workflow = null,
    action = null,
    priority = 'normal',
    batchKey = null,
    batchLabel = null
) => {
    try {
        await getDispatcher().dispatchNotification({
            userId: userId.toString(),
            orgId: orgId.toString(),
            message,
            link,
            type,
            workflow,
            action,
            priority,
            batchKey,
            batchLabel,
        });
    } catch (err) {
        logger.error(`Notification Error in notifyUser: ${err.message}`);
    }
};

module.exports = { notifyRole, notifyUser, dispatchNotification };
