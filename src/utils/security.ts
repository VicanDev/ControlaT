export const DISPOSABLE_DOMAINS = [
    'yopmail.com',
    'temp-mail.org',
    'tempmail.com',
    '10minutemail.com',
    'guerrillamail.com',
    'sharklasers.com',
    'throwawaymail.com',
    'mailinator.com',
    'getairmail.com',
    'dispostable.com',
    'yopmail.fr',
    'yopmail.net',
    'cool.fr.nf',
    'jetable.fr.nf',
    'nospam.ze.tc',
    'nomail.xl.cx',
    'mega.zik.dj',
    'speed.1s.fr',
    'courriel.fr.nf',
    'moncourrier.fr.nf',
    'monemail.fr.nf',
    'monmail.fr.nf'
]

export const isDisposableEmail = (email: string): boolean => {
    if (!email || !email.includes('@')) return false

    const domain = email.split('@')[1].toLowerCase().trim()
    return DISPOSABLE_DOMAINS.some(d => domain === d)
}
