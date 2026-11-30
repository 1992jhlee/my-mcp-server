import { createMcpHandler } from 'mcp-handler'
import { registerMcpServer } from '@/src/index'

const handler = async (request: Request) => {
    const cloudflareAccountId =
        request.headers.get('CLOUDFLARE_ACCOUNT_ID')?.trim() || undefined
    const cloudflareApiToken =
        request.headers.get('CLOUDFLARE_API_TOKEN')?.trim() || undefined

    return createMcpHandler(
        (server) => {
            registerMcpServer(server, { cloudflareAccountId, cloudflareApiToken })
        },
        {
            serverInfo: {
                name: 'typescript-mcp-server',
                version: '1.0.0'
            }
        }
    )(request)
}

export { handler as GET, handler as POST }

export const maxDuration = 60
export const runtime = 'nodejs'
