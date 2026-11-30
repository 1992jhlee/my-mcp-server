import {
    McpServer,
    ResourceNotFoundError,
    ResourceTemplate
} from '@modelcontextprotocol/server'
import { z } from 'zod'
import { findMockCity, mockCities } from './mock-data'

const FLUX_MODEL = '@cf/black-forest-labs/flux-1-schnell'

export type RegisterMcpServerOptions = {
    cloudflareAccountId?: string
    cloudflareApiToken?: string
}

export function registerMcpServer(
    server: McpServer,
    options: RegisterMcpServerOptions = {}
) {
    server.registerTool(
        'greet',
        {
            description: '이름과 언어를 입력하면 인사말을 반환합니다.',
            inputSchema: z.object({
                name: z.string().describe('인사할 사람의 이름'),
                language: z
                    .enum(['ko', 'en'])
                    .optional()
                    .default('en')
                    .describe('인사 언어 (기본값: en)')
            }),
            outputSchema: z.object({
                content: z
                    .array(
                        z.object({
                            type: z.literal('text'),
                            text: z.string().describe('인사말')
                        })
                    )
                    .describe('인사말')
            })
        },
        async ({ name, language }) => {
            const greeting =
                language === 'ko'
                    ? `안녕하세요, ${name}님!`
                    : `Hey there, ${name}! 👋 Nice to meet you!`

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: greeting
                    }
                ],
                structuredContent: {
                    content: [
                        {
                            type: 'text' as const,
                            text: greeting
                        }
                    ]
                }
            }
        }
    )

    const operators = ['+', '-', '*', '/'] as const

    server.registerTool(
        'calc',
        {
            description:
                '두 개의 숫자와 하나의 연산자를 입력받아 사칙연산 결과를 반환합니다.',
            inputSchema: z.object({
                a: z.number().describe('첫 번째 숫자'),
                b: z.number().describe('두 번째 숫자'),
                operator: z.enum(operators).describe('연산자 (+, -, *, /)')
            }),
            outputSchema: z.object({
                expression: z.string().describe('계산식'),
                result: z.number().describe('계산 결과')
            })
        },
        async ({ a, b, operator }) => {
            if (operator === '/' && b === 0) {
                return {
                    content: [
                        {
                            type: 'text' as const,
                            text: '0으로 나눌 수 없습니다.'
                        }
                    ],
                    isError: true
                }
            }

            const result =
                operator === '+'
                    ? a + b
                    : operator === '-'
                      ? a - b
                      : operator === '*'
                        ? a * b
                        : a / b

            const expression = `${a} ${operator} ${b} = ${result}`

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: expression
                    }
                ],
                structuredContent: {
                    expression,
                    result
                }
            }
        }
    )

    server.registerTool(
        'geo_code',
        {
            description:
                '도시 이름을 입력하면 해당 위치의 위도와 경도 좌표를 반환합니다.',
            inputSchema: z.object({
                city: z.string().trim().min(1).describe('검색할 도시 이름')
            }),
            outputSchema: z.object({
                name: z.string().describe('도시 이름'),
                country: z.string().describe('국가'),
                admin1: z.string().describe('행정구역'),
                latitude: z.number().describe('위도'),
                longitude: z.number().describe('경도'),
                timezone: z.string().describe('시간대')
            })
        },
        async ({ city }) => {
            const url = new URL(GEOCODING_URL)
            url.searchParams.set('name', city)
            url.searchParams.set('count', '1')
            url.searchParams.set('language', 'ko')

            try {
                const data = await fetchOpenMeteo<GeocodingResponse>(url.toString())
                const place = data.results?.[0]
                if (!place) {
                    return toolError(`'${city}'에 해당하는 도시를 찾을 수 없습니다.`)
                }

                const location = {
                    name: place.name,
                    country: place.country ?? '',
                    admin1: place.admin1 ?? '',
                    latitude: place.latitude,
                    longitude: place.longitude,
                    timezone: place.timezone ?? ''
                }
                const label = [location.name, location.admin1, location.country]
                    .filter((part, index, parts) => part && parts.indexOf(part) === index)
                    .join(', ')

                return {
                    content: [
                        {
                            type: 'text' as const,
                            text: `${label}: 위도 ${location.latitude}, 경도 ${location.longitude}`
                        }
                    ],
                    structuredContent: location
                }
            } catch (error) {
                const message =
                    error instanceof Error
                        ? error.message
                        : '좌표를 조회하지 못했습니다.'
                return toolError(message)
            }
        }
    )

    server.registerTool(
        'get_weather',
        {
            description: '위도와 경도를 입력하면 해당 좌표의 현재 날씨를 반환합니다.',
            inputSchema: z.object({
                latitude: z
                    .number()
                    .min(-90)
                    .max(90)
                    .describe('위도 (-90 ~ 90)'),
                longitude: z
                    .number()
                    .min(-180)
                    .max(180)
                    .describe('경도 (-180 ~ 180)')
            }),
            outputSchema: z.object({
                latitude: z.number().describe('조회에 사용된 위도'),
                longitude: z.number().describe('조회에 사용된 경도'),
                time: z.string().describe('관측 시각'),
                temperature: z.number().describe('기온'),
                apparentTemperature: z.number().describe('체감온도'),
                humidity: z.number().describe('상대습도'),
                precipitation: z.number().describe('강수량'),
                windSpeed: z.number().describe('풍속'),
                weatherCode: z.number().describe('WMO 날씨 코드'),
                weather: z.string().describe('날씨 설명'),
                units: z
                    .object({
                        temperature: z.string(),
                        apparentTemperature: z.string(),
                        humidity: z.string(),
                        precipitation: z.string(),
                        windSpeed: z.string()
                    })
                    .describe('각 값의 단위')
            })
        },
        async ({ latitude, longitude }) => {
            const url = new URL(FORECAST_URL)
            url.searchParams.set('latitude', String(latitude))
            url.searchParams.set('longitude', String(longitude))
            url.searchParams.set(
                'current',
                [
                    'temperature_2m',
                    'apparent_temperature',
                    'relative_humidity_2m',
                    'precipitation',
                    'weather_code',
                    'wind_speed_10m'
                ].join(',')
            )
            url.searchParams.set('timezone', 'auto')

            try {
                const data = await fetchOpenMeteo<ForecastResponse>(url.toString())
                const current = data.current
                if (!current) {
                    return toolError('현재 날씨 정보를 찾을 수 없습니다.')
                }

                const units = {
                    temperature: data.current_units?.temperature_2m ?? '°C',
                    apparentTemperature:
                        data.current_units?.apparent_temperature ?? '°C',
                    humidity: data.current_units?.relative_humidity_2m ?? '%',
                    precipitation: data.current_units?.precipitation ?? 'mm',
                    windSpeed: data.current_units?.wind_speed_10m ?? 'km/h'
                }
                const weather =
                    weatherDescriptions[current.weather_code] ??
                    `알 수 없는 날씨 (${current.weather_code})`
                const weatherReport = {
                    latitude: data.latitude,
                    longitude: data.longitude,
                    time: current.time,
                    temperature: current.temperature_2m,
                    apparentTemperature: current.apparent_temperature,
                    humidity: current.relative_humidity_2m,
                    precipitation: current.precipitation,
                    windSpeed: current.wind_speed_10m,
                    weatherCode: current.weather_code,
                    weather,
                    units
                }

                return {
                    content: [
                        {
                            type: 'text' as const,
                            text: `${weather} (${weatherReport.time}): 기온 ${weatherReport.temperature}${units.temperature}, 체감 ${weatherReport.apparentTemperature}${units.apparentTemperature}, 습도 ${weatherReport.humidity}${units.humidity}, 강수 ${weatherReport.precipitation}${units.precipitation}, 풍속 ${weatherReport.windSpeed}${units.windSpeed}`
                        }
                    ],
                    structuredContent: weatherReport
                }
            } catch (error) {
                const message =
                    error instanceof Error
                        ? error.message
                        : '날씨를 조회하지 못했습니다.'
                return toolError(message)
            }
        }
    )

    server.registerTool(
        'generate_image',
        {
            description:
                '프롬프트로 Flux Schnell 이미지를 생성하고 JPEG로 반환합니다. 요청 헤더 CLOUDFLARE_ACCOUNT_ID와 CLOUDFLARE_API_TOKEN을 사용합니다.',
            inputSchema: z.object({
                prompt: z
                    .string()
                    .trim()
                    .min(1)
                    .max(2048)
                    .describe('생성할 이미지 설명 (1~2048자)'),
                steps: z
                    .number()
                    .int()
                    .min(1)
                    .max(8)
                    .optional()
                    .default(4)
                    .describe('디퓨전 단계 (1~8, 기본값 4)'),
                seed: z
                    .number()
                    .int()
                    .min(0)
                    .optional()
                    .describe('재현용 시드. 생략하면 지정하지 않습니다.')
            }),
            outputSchema: z.object({
                model: z.string().describe('사용한 모델'),
                prompt: z.string().describe('생성에 사용한 프롬프트'),
                steps: z.number().describe('사용한 디퓨전 단계'),
                seed: z.number().nullable().describe('사용한 시드. 없으면 null')
            })
        },
        async ({ prompt, steps, seed }) => {
            const accountId = options.cloudflareAccountId
            const apiToken = options.cloudflareApiToken
            if (!accountId || !apiToken) {
                return toolError(
                    '이미지 생성에는 CLOUDFLARE_ACCOUNT_ID와 CLOUDFLARE_API_TOKEN 헤더가 필요합니다.'
                )
            }

            const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${FLUX_MODEL}`
            const body: { prompt: string; steps: number; seed?: number } = {
                prompt,
                steps
            }
            if (seed !== undefined) {
                body.seed = seed
            }

            let response: Response
            try {
                response = await fetch(url, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${apiToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(body)
                })
            } catch {
                return toolError('이미지 생성 서비스에 연결할 수 없습니다.')
            }

            let data: WorkersAiResponse
            try {
                data = (await response.json()) as WorkersAiResponse
            } catch {
                return toolError(
                    `이미지 생성 응답을 해석할 수 없습니다. (${response.status})`
                )
            }

            const image = data.result?.image?.trim()
            if (!response.ok || data.success === false || !image) {
                const detail = data.errors?.find((error) => error.message)?.message
                return toolError(
                    detail ?? `이미지 생성에 실패했습니다. (${response.status})`
                )
            }

            const generated = {
                model: FLUX_MODEL,
                prompt,
                steps,
                seed: seed ?? null
            }

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: `이미지를 생성했습니다. 모델 ${FLUX_MODEL}, steps ${steps}${seed === undefined ? '' : `, seed ${seed}`}`
                    },
                    {
                        type: 'image' as const,
                        data: image,
                        mimeType: 'image/jpeg'
                    }
                ],
                structuredContent: generated
            }
        }
    )

    server.registerResource(
        'mock-cities',
        MOCK_CITIES_URI,
        {
            title: '목업 도시 목록',
            description:
                '서버에 고정된 도시와 날씨 목업 데이터입니다. 실시간 관측값이 아닙니다.',
            mimeType: 'application/json'
        },
        async (uri) => jsonResource(uri.href, mockCities)
    )

    server.registerResource(
        'mock-city',
        new ResourceTemplate('mock://cities/{cityId}', {
            list: async () => ({
                resources: mockCities.map((city) => ({
                    uri: `mock://cities/${city.id}`,
                    name: `mock-city-${city.id}`,
                    title: `${city.name} 목업 날씨`,
                    description: `${city.admin1}의 고정 목업 날씨 스냅샷`,
                    mimeType: 'application/json'
                }))
            }),
            complete: {
                cityId: (value) =>
                    mockCities
                        .map((city) => city.id)
                        .filter((id) => id.startsWith(value))
            }
        }),
        {
            title: '목업 도시 날씨',
            description: '도시 id로 목업 날씨 스냅샷 한 건을 반환합니다.',
            mimeType: 'application/json'
        },
        async (uri, { cityId }) => {
            const id = resourceVariable(cityId)
            const city = findMockCity(id)
            if (!city) {
                throw new ResourceNotFoundError(
                    uri.href,
                    `'${id}'에 해당하는 목업 도시를 찾을 수 없습니다.`
                )
            }

            return jsonResource(uri.href, city)
        }
    )

    server.registerPrompt(
        'code_review',
        {
            title: '코드 리뷰',
            description:
                '코드를 입력하면 정형화된 코드 리뷰를 수행하도록 지시하는 프롬프트를 반환합니다.',
            argsSchema: z.object({
                code: z.string().trim().min(1).describe('리뷰할 소스 코드')
            })
        },
        ({ code }) => ({
            messages: [
                {
                    role: 'user' as const,
                    content: {
                        type: 'text' as const,
                        text: codeReviewPrompt(code)
                    }
                }
            ]
        })
    )
}

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search'
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'

const weatherDescriptions: Record<number, string> = {
    0: '맑음',
    1: '대체로 맑음',
    2: '구름 조금',
    3: '흐림',
    45: '안개',
    48: '상고대 안개',
    51: '약한 이슬비',
    53: '이슬비',
    55: '강한 이슬비',
    56: '약한 진눈깨비',
    57: '진눈깨비',
    61: '약한 비',
    63: '비',
    65: '강한 비',
    66: '약한 어는 비',
    67: '어는 비',
    71: '약한 눈',
    73: '눈',
    75: '강한 눈',
    77: '싸락눈',
    80: '약한 소나기',
    81: '소나기',
    82: '강한 소나기',
    85: '약한 눈 소나기',
    86: '강한 눈 소나기',
    95: '뇌우',
    96: '우박을 동반한 뇌우',
    99: '강한 우박을 동반한 뇌우'
}

type OpenMeteoError = {
    error?: boolean
    reason?: string
}

type GeocodingResult = {
    name: string
    latitude: number
    longitude: number
    country?: string
    admin1?: string
    timezone?: string
}

type GeocodingResponse = OpenMeteoError & {
    results?: GeocodingResult[]
}

type CurrentWeather = {
    time: string
    temperature_2m: number
    apparent_temperature: number
    relative_humidity_2m: number
    precipitation: number
    weather_code: number
    wind_speed_10m: number
}

type ForecastResponse = OpenMeteoError & {
    latitude: number
    longitude: number
    current?: CurrentWeather
    current_units?: {
        temperature_2m?: string
        apparent_temperature?: string
        relative_humidity_2m?: string
        precipitation?: string
        wind_speed_10m?: string
    }
}

function toolError(message: string) {
    return {
        content: [
            {
                type: 'text' as const,
                text: message
            }
        ],
        isError: true as const
    }
}

type WorkersAiResponse = {
    success?: boolean
    errors?: Array<{ message?: string }>
    result?: {
        image?: string
    } | null
}

async function fetchOpenMeteo<T extends OpenMeteoError>(url: string): Promise<T> {
    let response: Response
    try {
        response = await fetch(url)
    } catch {
        throw new Error('날씨 서비스에 연결할 수 없습니다.')
    }

    let data: T
    try {
        data = (await response.json()) as T
    } catch {
        throw new Error(`날씨 서비스 응답을 해석할 수 없습니다. (${response.status})`)
    }

    if (!response.ok || data.error) {
        throw new Error(data.reason ?? `요청에 실패했습니다. (${response.status})`)
    }

    return data
}

const MOCK_CITIES_URI = 'mock://cities'

function jsonResource(uri: string, data: unknown) {
    return {
        contents: [
            {
                uri,
                mimeType: 'application/json',
                text: JSON.stringify(data, null, 2)
            }
        ]
    }
}

function resourceVariable(value: string | string[] | undefined): string {
    if (Array.isArray(value)) {
        return value[0] ?? ''
    }
    return value ?? ''
}

function codeReviewPrompt(code: string): string {
    return `당신은 시니어 엔지니어입니다. 아래 코드만 근거로 코드 리뷰를 작성하세요. 실행하지 않은 내용은 사실처럼 단정하지 마세요.

반드시 다음 형식으로만 답하세요.

## 요약
전체 평가를 두 문장 이내로 적습니다.

## 발견 사항
문제가 없으면 "발견 사항 없음"이라고 적습니다. 있으면 심각도가 높은 순서로 적습니다.

### [심각도] 제목
- 위치: 함수, 타입, 또는 식별할 수 있는 코드 위치
- 문제: 무엇이 잘못되었는지
- 영향: 버그, 보안, 성능, 유지보수 중 어디에 해당하는지
- 제안: 고칠 방향. 짧은 수정이 분명할 때만 코드 조각을 포함합니다.

심각도는 Critical, Major, Minor, Nit 중 하나만 사용합니다.
- Critical: 데이터 손실, 보안 취약점, 잘못된 결과
- Major: 자주 깨지거나 유지보수를 막는 결함
- Minor: 제한된 영향의 결함
- Nit: 동작에는 영향이 없는 스타일이나 이름

## 잘된 점
유지할 만한 점을 짧게 적습니다. 없으면 "없음".

## 확인이 더 필요한 부분
코드만으로 판단할 수 없는 항목만 적습니다. 없으면 "없음".

리뷰 대상 코드:
<code>
${code}
</code>`
}
