export const maskValue = (value: string | undefined | null) => {
    if (!value) return '*****';
    if (value.includes('@')) {
        const [user, domain] = value.split('@');
        return `${user.slice(0, 2)}***@${domain}`;
    }
    // IP mask
    if (/^\d{1,3}\./.test(value)) {
        return value.split('.').map((p, i) => i > 1 ? '***' : p).join('.');
    }
    // Name mask
    if (value.length > 3) {
        return value.slice(0, 1) + '***' + value.slice(-1);
    }
    return '***';
};
