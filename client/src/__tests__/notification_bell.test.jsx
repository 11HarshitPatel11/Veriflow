import { describe, it, expect } from 'vitest';
import { groupNotifications } from '../utils/notificationGrouping';

describe('Smart Notifications STEP 7: Bell Grouping & Badge Count', () => {
    it('counts only unread urgent + normal notifications in badgeCount and separates low priority', () => {
        const grouped = groupNotifications([
            { _id: '1', priority: 'urgent', isRead: false, message: 'Gate cleared' },
            { _id: '2', priority: 'normal', isRead: false, message: '2 updates in Website revamp' },
            { _id: '3', priority: 'normal', isRead: true, message: 'Already read' },
            { _id: '4', priority: 'low', isRead: false, message: 'Health score dropped' },
        ]);

        expect(grouped.badgeCount).toBe(2);
        expect(grouped.urgent).toHaveLength(1);
        expect(grouped.normal).toHaveLength(2);
        expect(grouped.low).toHaveLength(1);
    });
});
