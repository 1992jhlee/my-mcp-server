export default function HomePage() {
    return (
        <main>
            <h1>TypeScript MCP Server</h1>
            <p>
                MCP 클라이언트는 <code>/api/mcp</code>에 Streamable HTTP로
                연결합니다.
            </p>
            <p>
                이미지 생성 도구는 요청 헤더 <code>CLOUDFLARE_ACCOUNT_ID</code>와{' '}
                <code>CLOUDFLARE_API_TOKEN</code>으로 Cloudflare 자격 증명을
                받습니다. 다른 도구는 이 헤더 없이 사용할 수 있습니다.
            </p>
        </main>
    )
}
