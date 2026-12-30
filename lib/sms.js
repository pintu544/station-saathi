export const phonePattern = /^\+[1-9]\d{7,14}$/
export const pending = ['accepted', 'scheduled', 'queued', 'sending', 'sent']
export const statuses = [...pending, 'delivered', 'undelivered', 'failed', 'canceled']
