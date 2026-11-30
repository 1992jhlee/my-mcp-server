export type MockWeather = {
    time: string
    temperature: number
    apparentTemperature: number
    humidity: number
    precipitation: number
    windSpeed: number
    weatherCode: number
    weather: string
    units: {
        temperature: string
        apparentTemperature: string
        humidity: string
        precipitation: string
        windSpeed: string
    }
}

export type MockCity = {
    id: string
    name: string
    country: string
    admin1: string
    latitude: number
    longitude: number
    timezone: string
    weather: MockWeather
}

const units: MockWeather['units'] = {
    temperature: '°C',
    apparentTemperature: '°C',
    humidity: '%',
    precipitation: 'mm',
    windSpeed: 'km/h'
}

export const mockCities: MockCity[] = [
    {
        id: 'seoul',
        name: '서울',
        country: '대한민국',
        admin1: '서울특별시',
        latitude: 37.5665,
        longitude: 126.978,
        timezone: 'Asia/Seoul',
        weather: {
            time: '2026-11-30T14:00',
            temperature: 6.4,
            apparentTemperature: 3.1,
            humidity: 48,
            precipitation: 0,
            windSpeed: 11.2,
            weatherCode: 1,
            weather: '대체로 맑음',
            units
        }
    },
    {
        id: 'busan',
        name: '부산',
        country: '대한민국',
        admin1: '부산광역시',
        latitude: 35.1796,
        longitude: 129.0756,
        timezone: 'Asia/Seoul',
        weather: {
            time: '2026-11-30T14:00',
            temperature: 11.8,
            apparentTemperature: 9.4,
            humidity: 62,
            precipitation: 0.2,
            windSpeed: 18.6,
            weatherCode: 3,
            weather: '흐림',
            units
        }
    },
    {
        id: 'jeju',
        name: '제주',
        country: '대한민국',
        admin1: '제주특별자치도',
        latitude: 33.4996,
        longitude: 126.5312,
        timezone: 'Asia/Seoul',
        weather: {
            time: '2026-11-30T14:00',
            temperature: 13.1,
            apparentTemperature: 11.6,
            humidity: 74,
            precipitation: 1.4,
            windSpeed: 22.3,
            weatherCode: 61,
            weather: '약한 비',
            units
        }
    },
    {
        id: 'incheon',
        name: '인천',
        country: '대한민국',
        admin1: '인천광역시',
        latitude: 37.4563,
        longitude: 126.7052,
        timezone: 'Asia/Seoul',
        weather: {
            time: '2026-11-30T14:00',
            temperature: 5.9,
            apparentTemperature: 2.2,
            humidity: 55,
            precipitation: 0,
            windSpeed: 16.8,
            weatherCode: 2,
            weather: '구름 조금',
            units
        }
    }
]

export function findMockCity(id: string): MockCity | undefined {
    return mockCities.find((city) => city.id === id)
}
