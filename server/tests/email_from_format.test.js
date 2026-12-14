const { formatFromAddress } = require('../src/services/email.service');

describe('EMAIL_FROM Formatting', () => {
    const originalEmailFrom = process.env.EMAIL_FROM;

    afterEach(() => {
        if (originalEmailFrom === undefined) {
            delete process.env.EMAIL_FROM;
        } else {
            process.env.EMAIL_FROM = originalEmailFrom;
        }
    });

    it('uses EMAIL_FROM as-is when it already contains <...>', () => {
        process.env.EMAIL_FROM = 'Veriflow <noreply@hariommodi.online>';
        expect(formatFromAddress()).toBe('Veriflow <noreply@hariommodi.online>');
    });

    it('wraps bare EMAIL_FROM address as "Veriflow <address>"', () => {
        process.env.EMAIL_FROM = 'noreply@hariommodi.online';
        expect(formatFromAddress()).toBe('Veriflow <noreply@hariommodi.online>');
    });

    it('falls back to default "Veriflow <noreply@veriflow.com>" when EMAIL_FROM is empty or unset', () => {
        process.env.EMAIL_FROM = '';
        expect(formatFromAddress()).toBe('Veriflow <noreply@veriflow.com>');

        process.env.EMAIL_FROM = '   ';
        expect(formatFromAddress()).toBe('Veriflow <noreply@veriflow.com>');

        delete process.env.EMAIL_FROM;
        expect(formatFromAddress()).toBe('Veriflow <noreply@veriflow.com>');
    });
});
