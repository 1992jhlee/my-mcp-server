# TypeScript MCP Server 보일러플레이트

Next.js와 `mcp-handler`로 Vercel에 배포할 수 있는 Streamable HTTP MCP 서버입니다. 클라이언트는 `/api/mcp`로 연결합니다.

## 📁 프로젝트 구조

```
typescript-mcp-server-boilerplate/
├── app/
│   ├── api/mcp/route.ts  # Streamable HTTP 엔드포인트
│   ├── layout.tsx
│   └── page.tsx
├── src/
│   └── index.ts          # 도구, 리소스, 프롬프트 등록
├── package.json
├── tsconfig.json
└── README.md
```

## 🚀 시작하기

Node.js 22 이상이 필요합니다.

### 1. 의존성 설치

```bash
pnpm install
```

### 2. 개발 서버 실행

```bash
pnpm dev
```

MCP 엔드포인트는 `http://localhost:3000/api/mcp`입니다. `greet`, `calc`, `geo_code`, `get_weather`, 리소스, 프롬프트는 추가 헤더 없이 사용할 수 있습니다. `generate_image`만 요청 헤더 `CLOUDFLARE_ACCOUNT_ID`와 `CLOUDFLARE_API_TOKEN`이 필요합니다. 자격 증명은 서버에 저장하지 않고, 해당 요청의 이미지 생성 호출에만 사용합니다.

### 3. 프로덕션 빌드

```bash
pnpm build
pnpm start
```

Vercel에 배포하면 엔드포인트는 `https://<project>.vercel.app/api/mcp`입니다. 이미지 생성을 쓰는 클라이언트는 같은 `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` 헤더를 보냅니다.

### 4. MCP Inspector

```bash
npx @modelcontextprotocol/inspector@latest --server-url http://localhost:3000/api/mcp --transport http
```

도구 목록만 확인할 때는 다음 명령을 사용합니다.

```bash
npx @modelcontextprotocol/inspector@latest --cli http://localhost:3000/api/mcp --transport http --method tools/list
```

## 🛠️ 개발 가이드

### MCP 도구(Tool) 추가하기

이 프로젝트의 도구는 `src/index.ts`의 `registerMcpServer`에서 `server.registerTool`로 등록합니다. `inputSchema`에는 Zod 객체 스키마를 넘깁니다.

```typescript
import { z } from 'zod'

// 계산기 도구 추가
server.tool(
    'calculator',
    {
        operation: z
            .enum(['add', 'subtract', 'multiply', 'divide'])
            .describe('수행할 연산 (add, subtract, multiply, divide)'),
        a: z.number().describe('첫 번째 숫자'),
        b: z.number().describe('두 번째 숫자')
    },
    async ({ operation, a, b }) => {
        // 연산 수행
        let result: number
        switch (operation) {
            case 'add':
                result = a + b
                break
            case 'subtract':
                result = a - b
                break
            case 'multiply':
                result = a * b
                break
            case 'divide':
                if (b === 0) throw new Error('0으로 나눌 수 없습니다')
                result = a / b
                break
            default:
                throw new Error('지원하지 않는 연산입니다')
        }

        const operationSymbols = {
            add: '+',
            subtract: '-',
            multiply: '×',
            divide: '÷'
        } as const

        const operationSymbol =
            operationSymbols[operation as keyof typeof operationSymbols]

        return {
            content: [
                {
                    type: 'text',
                    text: `${a} ${operationSymbol} ${b} = ${result}`
                }
            ]
        }
    }
)
```

#### 더 복잡한 도구 예시

```typescript
// 날씨 정보 조회 도구
server.tool(
    'get_weather',
    {
        city: z.string().describe('날씨를 조회할 도시명'),
        unit: z
            .enum(['celsius', 'fahrenheit'])
            .optional()
            .default('celsius')
            .describe('온도 단위 (기본값: celsius)')
    },
    async ({ city, unit }) => {
        try {
            // 실제 날씨 API 호출 로직 (예시)
            const weatherData = await fetchWeatherData(city, unit)

            return {
                content: [
                    {
                        type: 'text',
                        text: `${city}의 현재 날씨:
온도: ${weatherData.temperature}°${unit === 'celsius' ? 'C' : 'F'}
날씨: ${weatherData.condition}
습도: ${weatherData.humidity}%
풍속: ${weatherData.windSpeed}km/h`
                    }
                ]
            }
        } catch (error) {
            throw new Error(
                `날씨 정보를 가져올 수 없습니다: ${(error as Error).message}`
            )
        }
    }
)

// 도우미 함수
async function fetchWeatherData(city: string, unit: string) {
    // 실제 날씨 API 호출 구현
    // 여기서는 예시 데이터 반환
    return {
        temperature: unit === 'celsius' ? 22 : 72,
        condition: '맑음',
        humidity: 65,
        windSpeed: 12
    }
}
```

### 리소스 추가하기

MCP 서버에 리소스를 추가하여 외부 데이터나 파일에 대한 접근을 제공할 수 있습니다:

```typescript
// 리소스 등록
server.resource(
    'example-file',
    'file://example.txt',
    {
        name: '예시 텍스트 파일',
        description: '예시 텍스트 파일 설명',
        mimeType: 'text/plain'
    },
    async () => {
        return {
            contents: [
                {
                    uri: 'file://example.txt',
                    mimeType: 'text/plain',
                    text: '예시 파일 내용입니다.'
                }
            ]
        }
    }
)

// 동적 리소스 예시
server.resource(
    'app-settings',
    'config://settings',
    {
        name: '애플리케이션 설정',
        description: '애플리케이션의 현재 설정 정보',
        mimeType: 'application/json'
    },
    async () => {
        const settings = {
            theme: 'dark',
            language: 'ko-KR',
            notifications: true,
            lastUpdated: new Date().toISOString()
        }

        return {
            contents: [
                {
                    uri: 'config://settings',
                    mimeType: 'application/json',
                    text: JSON.stringify(settings, null, 2)
                }
            ]
        }
    }
)
```

## 📦 주요 의존성

- **next**: Vercel에 배포하는 App Router 애플리케이션
- **mcp-handler**: MCP 서버를 Streamable HTTP 라우트로 연결
- **@modelcontextprotocol/server**: MCP 서버 SDK
- **zod**: TypeScript 우선 스키마 검증 라이브러리

## 🔧 스크립트

- `pnpm dev`: 개발 서버
- `pnpm build`: 프로덕션 빌드
- `pnpm start`: 빌드 결과 실행

## 📋 사용 예시

### 완전한 서버 예시

도구는 `registerMcpServer` 안에서 등록하고, HTTP 라우트가 Cloudflare 헤더를 넘깁니다.

```typescript
// app/api/mcp/route.ts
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
```

## 🔧 Cursor MCP 연결

`.cursor/mcp.json`은 로컬 클라이언트 설정이며 Git에 포함하지 않습니다. 개발 서버를 실행한 뒤 프로젝트에 다음 파일을 만듭니다. `CLOUDFLARE_ACCOUNT_ID`와 `CLOUDFLARE_API_TOKEN`은 사용자 환경 변수로 두고, 값을 파일에 적지 않습니다. 헤더가 없어도 이미지 생성 외의 도구는 동작합니다.

```json
{
    "mcpServers": {
        "typescript-mcp-server": {
            "url": "http://localhost:3000/api/mcp",
            "headers": {
                "CLOUDFLARE_ACCOUNT_ID": "${env:CLOUDFLARE_ACCOUNT_ID}",
                "CLOUDFLARE_API_TOKEN": "${env:CLOUDFLARE_API_TOKEN}"
            }
        }
    }
}
```

배포된 서버는 `url`을 `https://<project>.vercel.app/api/mcp`로 바꿉니다.

### 테스트 명령어

Cursor MCP에서 다음과 같이 테스트해볼 수 있습니다:

- "5 더하기 3은 얼마야?" (계산기 도구 테스트)
- "안녕하세요 라고 인사해줘" (인사 도구 테스트)
- 서버 정보 리소스 조회

## 🔗 참고 자료

- [Model Context Protocol 공식 문서](https://modelcontextprotocol.io/)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [Vercel에 MCP 서버 배포](https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel)
- [mcp-handler](https://github.com/vercel/mcp-handler)
- [Zod 문서](https://zod.dev/)

## 📄 라이선스

MIT
