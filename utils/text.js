function asString(value) {
    return typeof value === 'string' ? value : '';
}

function clean(value, max = 200) {
    return asString(value).replace(/[<>]/g, '').trim().slice(0, max);
}

function escapeRegex(value) {
    return asString(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function safeNext(value) {
    if (typeof value !== 'string') return '';
    if (!value.startsWith('/') || value.startsWith('//') || value.includes('://') || value.includes('\\')) return '';
    return value.slice(0, 300);
}

function formatPrice(value) {
    if (value === undefined || value === null || value === '' || Number.isNaN(Number(value))) return 'Price on request';
    return `Rs ${Number(value).toLocaleString('en-PK')}`;
}

function formatNumber(value) {
    if (value === undefined || value === null || value === '' || Number.isNaN(Number(value))) return '';
    return Number(value).toLocaleString('en-PK');
}

module.exports = { asString, clean, escapeRegex, safeNext, formatPrice, formatNumber };
