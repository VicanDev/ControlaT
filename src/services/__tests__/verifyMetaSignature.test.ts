import { createHmac, webcrypto } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { verifyMetaSignature } from '../../../supabase/functions/_shared/verifyMetaSignature'

describe('Meta webhook signature verification', () => {
    const secret = 'test-app-secret'
    const body = new TextEncoder().encode('{"entry":[]}')
    const signature = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`

    beforeAll(() => vi.stubGlobal('crypto', webcrypto))
    afterAll(() => vi.unstubAllGlobals())

    it('accepts a valid signature for the exact payload', async () => {
        expect(await verifyMetaSignature(body, signature, secret)).toBe(true)
    })

    it('rejects altered payloads, missing secrets and malformed signatures', async () => {
        expect(await verifyMetaSignature(new TextEncoder().encode('{}'), signature, secret)).toBe(false)
        expect(await verifyMetaSignature(body, signature, '')).toBe(false)
        expect(await verifyMetaSignature(body, 'sha256=invalid', secret)).toBe(false)
        expect(await verifyMetaSignature(body, null, secret)).toBe(false)
    })
})
