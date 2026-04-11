import axios, { type AxiosInstance, type AxiosRequestConfig } from "axios"

export const MELODYNE_API = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:8000",
  timeout: 120_000, // transcription can take 30–90s on CPU
  headers: {
    Accept: "application/json",
  },
})

export class HttpClient {
  private static async request<T>(
    axiosInstance: AxiosInstance,
    config: AxiosRequestConfig,
  ): Promise<T> {
    const response = await axiosInstance.request<T>(config)
    return response.data
  }

  static async get<T>(
    axiosInstance: AxiosInstance,
    { url, params }: { url: string; params?: unknown },
  ): Promise<T> {
    return this.request<T>(axiosInstance, { method: "get", url, params })
  }

  static async post<T>(
    axiosInstance: AxiosInstance,
    {
      url,
      data,
      options,
    }: { url: string; data: unknown; options?: AxiosRequestConfig },
  ): Promise<T> {
    return this.request<T>(axiosInstance, {
      method: "post",
      url,
      data,
      ...options,
    })
  }
}
