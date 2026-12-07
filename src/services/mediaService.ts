const CLOUD_NAME = 'vbfbgqzq'
const UPLOAD_PRESET = 'chat_upload'

const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_FILE_SIZE = 25 * 1024 * 1024 // 25MB

export type UploadMediaResult = {
    url: string
    fileName: string
}

// Tải file (ảnh, video hoặc tài liệu) lên Cloudinary và trả về đường dẫn
export async function uploadMediaFile(
    file: File,
    kind: 'image' | 'video' | 'file'
): Promise<UploadMediaResult> {
    if (kind === 'image' && file.size > MAX_IMAGE_SIZE) {
        throw new Error('Ảnh không được vượt quá 5MB')
    }

    if ((kind === 'video' || kind === 'file') && file.size > MAX_FILE_SIZE) {
        throw new Error('Tệp không được vượt quá 25MB')
    }

    // Đóng gói file vào FormData để gửi lên Cloudinary
    const formData = new FormData()
    formData.append('file', file)
    formData.append('upload_preset', UPLOAD_PRESET)

    const response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`,
        {
            method: 'POST',
            body: formData
        }
    )

    const data = (await response.json()) as {
        secure_url?: string
        error?: { message?: string }
    }

    if (!response.ok || !data.secure_url) {
        throw new Error(data.error?.message || 'Tải tệp lên thất bại')
    }

    return {
        url: data.secure_url,
        fileName: file.name
    }
}