import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { encodeFormattedMessage, STICKER_LIST } from '../messageFormat'
import type { FontSizeOption, TextCase } from '../messageFormat'
import { uploadMediaFile } from '../../../services/mediaService'
import '../messages.css'

type MessageInputProps = {
    onSend: (content: string) => void | Promise<void>
}

function MessageInput({ onSend }: MessageInputProps) {
    const [message, setMessage] = useState('')
    const [sending, setSending] = useState(false)
    const [uploadError, setUploadError] = useState('')

    // Trạng thái Rich Text
    const [textCase, setTextCase] = useState<TextCase>('normal')
    const [fontSize, setFontSize] = useState<FontSizeOption>(14)

    // Chỉ mở 1 bảng phụ tại một thời điểm: bảng Sticker hoặc bảng Rich Text
    const [openPanel, setOpenPanel] = useState<'none' | 'sticker' | 'richtext'>('none')

    // Dùng để mở cửa sổ chọn file Ảnh, Video hoặc Tài liệu từ máy tính
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [pickKind, setPickKind] = useState<'image' | 'video' | 'file'>('image')

    const togglePanel = (target: 'sticker' | 'richtext') => {
        setOpenPanel((prev) => (prev === target ? 'none' : target))
    }

    // Mở cửa sổ chọn file đúng loại (ảnh, video hoặc file bất kỳ)
    const handleOpenFilePicker = (kind: 'image' | 'video' | 'file') => {
        if (sending) return
        setUploadError('')
        setPickKind(kind)

        if (fileInputRef.current) {
            if (kind === 'image') fileInputRef.current.accept = 'image/*'
            else if (kind === 'video') fileInputRef.current.accept = 'video/*'
            else fileInputRef.current.accept = '*/*'

            fileInputRef.current.click()
        }
    }

    // Tải file vừa chọn lên Cloudinary rồi gửi đường dẫn qua WebSocket
    const handleSelectFile = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file || sending) return

        setSending(true)
        setUploadError('')
        try {
            const uploaded = await uploadMediaFile(file, pickKind)

            if (pickKind === 'image') {
                await onSend(
                    encodeFormattedMessage({ kind: 'image', url: uploaded.url })
                )
            } else if (pickKind === 'video') {
                await onSend(
                    encodeFormattedMessage({ kind: 'video', url: uploaded.url })
                )
            } else {
                await onSend(
                    encodeFormattedMessage({
                        kind: 'file',
                        url: uploaded.url,
                        fileName: uploaded.fileName
                    })
                )
            }
        } catch (err) {
            setUploadError(
                err instanceof Error ? err.message : 'Gửi tệp thất bại'
            )
        } finally {
            setSending(false)
        }
    }

    // Gửi tin nhắn chữ (có hoặc không có định dạng Rich Text)
    const handleSendText = async () => {
        const content = message.trim()
        if (!content || sending) return

        setSending(true)
        setUploadError('')
        try {
            const payload =
                textCase === 'normal' && fontSize === 14
                    ? content
                    : encodeFormattedMessage({
                          kind: 'rich',
                          text: content,
                          textCase,
                          fontSize
                      })

            await onSend(payload)
            setMessage('')
        } catch {
            // Giữ lại nội dung nếu gửi thất bại
        } finally {
            setSending(false)
        }
    }

    // Gửi sticker khi người dùng bấm chọn
    const handleSendSticker = async (sticker: string) => {
        if (sending) return
        setSending(true)
        setUploadError('')
        try {
            await onSend(encodeFormattedMessage({ kind: 'sticker', sticker }))
            setOpenPanel('none')
        } finally {
            setSending(false)
        }
    }

    // Kiểm tra xem có đang bật định dạng chữ nào không để sáng nhẹ nút A
    const hasRichFormat = textCase !== 'normal' || fontSize !== 14

    // Xem trước in hoa/in thường và cỡ chữ ngay trong ô nhập
    const inputStyle = {
        textTransform:
            textCase === 'upper'
                ? ('uppercase' as const)
                : textCase === 'lower'
                  ? ('lowercase' as const)
                  : ('none' as const),
        fontSize: `${fontSize}px`
    }

    return (
        <div className="chat-window__composer">
            {/* Input ẩn để mở hộp thoại chọn file trên máy tính */}
            <input
                ref={fileInputRef}
                type="file"
                style={{ display: 'none' }}
                onChange={handleSelectFile}
            />

            {/* Báo lỗi nếu file quá dung lượng hoặc tải lên thất bại */}
            {uploadError && (
                <p className="composer-error">{uploadError}</p>
            )}

            {/* Bảng chọn sticker xổ ra phía trên */}
            {openPanel === 'sticker' && (
                <div className="sticker-picker">
                    {STICKER_LIST.map((sticker) => (
                        <button
                            key={sticker}
                            type="button"
                            className="sticker-picker__item"
                            onClick={() => handleSendSticker(sticker)}
                            disabled={sending}
                        >
                            {sticker}
                        </button>
                    ))}
                </div>
            )}

            {/* Thanh định dạng Rich Text (chỉ hiện khi bấm nút A) */}
            {openPanel === 'richtext' && (
                <div className="richtext-bar">
                    <button
                        type="button"
                        className={textCase === 'upper' ? 'toolbar-btn--active' : ''}
                        onClick={() =>
                            setTextCase((prev) => (prev === 'upper' ? 'normal' : 'upper'))
                        }
                    >
                        In hoa (AA)
                    </button>

                    <button
                        type="button"
                        className={textCase === 'lower' ? 'toolbar-btn--active' : ''}
                        onClick={() =>
                            setTextCase((prev) => (prev === 'lower' ? 'normal' : 'lower'))
                        }
                    >
                        In thường (aa)
                    </button>

                    <select
                        className="toolbar-select"
                        value={fontSize}
                        onChange={(e) =>
                            setFontSize(Number(e.target.value) as FontSizeOption)
                        }
                    >
                        <option value={14}>Cỡ chữ 14px</option>
                        <option value={18}>Cỡ chữ 18px</option>
                        <option value={22}>Cỡ chữ 22px</option>
                    </select>
                </div>
            )}

            {/* Thanh công cụ gọn kiểu Zalo */}
            <div className="chat-window__toolbar">
                {/* Nút chọn Sticker */}
                <button
                    type="button"
                    className={openPanel === 'sticker' ? 'toolbar-btn--active' : ''}
                    onClick={() => togglePanel('sticker')}
                    title="Gửi Sticker"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                        <line x1="9" y1="9" x2="9.01" y2="9" />
                        <line x1="15" y1="9" x2="15.01" y2="9" />
                    </svg>
                </button>

                {/* Nút gửi Hình ảnh */}
                <button
                    type="button"
                    onClick={() => handleOpenFilePicker('image')}
                    disabled={sending}
                    title="Gửi hình ảnh"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                    </svg>
                </button>

                {/* Nút gửi Video */}
                <button
                    type="button"
                    onClick={() => handleOpenFilePicker('video')}
                    disabled={sending}
                    title="Gửi video"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="5" width="15" height="14" rx="2" ry="2" />
                        <polygon points="17 9 22 6 22 18 17 15 17 9" />
                    </svg>
                </button>

                {/* Nút đính kèm File */}
                <button
                    type="button"
                    onClick={() => handleOpenFilePicker('file')}
                    disabled={sending}
                    title="Gửi tệp đính kèm"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                    </svg>
                </button>

                {/* Nút Rich Text */}
                <button
                    type="button"
                    className={
                        openPanel === 'richtext' || hasRichFormat
                            ? 'toolbar-btn--active'
                            : ''
                    }
                    onClick={() => togglePanel('richtext')}
                    title="Định dạng chữ (Rich Text)"
                >
                    A
                </button>
            </div>

            {/* Ô nhập nội dung và nút Gửi */}
            <div className="chat-window__input-row">
                <textarea
                    placeholder="Nhập tin nhắn..."
                    rows={1}
                    style={inputStyle}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    disabled={sending}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                            event.preventDefault()
                            handleSendText()
                        }
                    }}
                />

                <button
                    type="button"
                    className="chat-window__send-button"
                    onClick={handleSendText}
                    disabled={sending || !message.trim()}
                >
                    {sending ? 'Đang gửi...' : 'Gửi'}
                </button>
            </div>
        </div>
    )
}

export default MessageInput