/** Verify Meta's X-Hub-Signature-256 against the exact request body. */
export async function verifyMetaSignature(body: Uint8Array, signature: string | null, secret: string): Promise<boolean> {
    if (!secret || !signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) return false
    const key = await crypto.subtle.importKey(
        'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
    )
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, body))
    const expected = signature.slice(7).toLowerCase()
    let difference = 0
    for (let i = 0; i < mac.length; i++) {
        difference |= mac[i] ^ parseInt(expected.slice(i * 2, i * 2 + 2), 16)
    }
    return difference === 0
}
