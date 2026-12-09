// Tiền tố dùng để nhận biết tin nhắn có định dạng đặc biệt do Frontend đóng gói
const FORMAT_PREFIX = '__chat__:'

export type TextCase = 'normal' | 'upper' | 'lower'
export type FontSizeOption = 14 | 18 | 22

// Các loại nội dung đặc biệt gửi qua trường mes của API
export type FormattedMessagePayload =
    | {
          kind: 'rich'
          text: string
          textCase: TextCase
          fontSize: FontSizeOption
      }
    | {
          kind: 'sticker'
          sticker: string
      }
    | {
          kind: 'image'
          url: string
      }
    | {
          kind: 'video'
          url: string
      }
    | {
          kind: 'file'
          url: string
          fileName: string
      }

// Danh sách sticker có sẵn để người dùng chọn nhanh
export const STICKER_LIST = [
    '😀', '😂', '😍', '🥰', '😎', '😭',
    '👍', '❤️', '🔥', '🎉', '🙏', '👏'
]

// Đóng gói object thành chuỗi gửi qua API (mã hóa emoji sang unicode để DB không bị lỗi dấu ?)
export function encodeFormattedMessage(payload: FormattedMessagePayload): string {
    const json = JSON.stringify(payload).replace(
        /[\uD800-\uDFFF]/g,
        (char) => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0')
    )

    return `${FORMAT_PREFIX}${json}`
}

// Giải mã chuỗi mes nhận được từ server; nếu là tin nhắn chữ thường thì trả về null
export function parseFormattedMessage(raw: string): FormattedMessagePayload | null {
    if (!raw.startsWith(FORMAT_PREFIX)) {
        return null
    }

    try {
        const parsed = JSON.parse(raw.slice(FORMAT_PREFIX.length)) as Partial<FormattedMessagePayload>

        if (!parsed || typeof parsed !== 'object' || typeof parsed.kind !== 'string') {
            return null
        }

        if (parsed.kind === 'rich' && typeof parsed.text === 'string') {
            return {
                kind: 'rich',
                text: parsed.text,
                textCase:
                    parsed.textCase === 'upper' || parsed.textCase === 'lower'
                        ? parsed.textCase
                        : 'normal',
                fontSize:
                    parsed.fontSize === 14 || parsed.fontSize === 18 || parsed.fontSize === 22
                        ? parsed.fontSize
                        : 14
            }
        }

        if (parsed.kind === 'sticker' && typeof parsed.sticker === 'string') {
            return { kind: 'sticker', sticker: parsed.sticker }
        }

        if (parsed.kind === 'image' && typeof parsed.url === 'string') {
            return { kind: 'image', url: parsed.url }
        }

        if (parsed.kind === 'video' && typeof parsed.url === 'string') {
            return { kind: 'video', url: parsed.url }
        }

        if (
            parsed.kind === 'file' &&
            typeof parsed.url === 'string' &&
            typeof parsed.fileName === 'string'
        ) {
            return {
                kind: 'file',
                url: parsed.url,
                fileName: parsed.fileName
            }
        }

        return null
    } catch {
        return null
    }
}

// Lấy chữ ngắn gọn để hiện ở cột danh sách cuộc trò chuyện bên trái
export function getMessagePreview(raw: string): string {
    const parsed = parseFormattedMessage(raw)
    if (!parsed) return raw

    if (parsed.kind === 'rich') return parsed.text
    if (parsed.kind === 'sticker') return `[Sticker] ${parsed.sticker}`
    if (parsed.kind === 'image') return '[Hình ảnh]'
    if (parsed.kind === 'video') return '[Video]'
    if (parsed.kind === 'file') return `[Tệp] ${parsed.fileName}`

    return raw
}