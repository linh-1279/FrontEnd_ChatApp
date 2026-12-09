import { useState } from 'react'
import type { ChatMessage } from '../messageTypes'
import { parseFormattedMessage } from '../messageFormat'
import '../messages.css'

type MessageBubbleProps = {
    message: ChatMessage
    currentUserName: string
}

// Tự động biến các đường dẫn http/https trong nội dung thành link bấm được
function renderTextWithLinks(text: string) {
    const parts = text.split(/(https?:\/\/[^\s]+)/g)

    return parts.map((part, index) => {
        if (part.startsWith('http://') || part.startsWith('https://')) {
            return (
                <a
                    key={index}
                    className="message-link"
                    href={part}
                    target="_blank"
                    rel="noreferrer"
                >
                    {part}
                </a>
            )
        }

        return part
    })
}

function MessageBubble({
    message,
    currentUserName
}: MessageBubbleProps) {
    const [previewOpen, setPreviewOpen] = useState(false)

    const isMine = message.name === currentUserName
    const formatted = parseFormattedMessage(message.mes)

    const getTextTransform = () => {
        if (!formatted || formatted.kind !== 'rich') return 'none'
        if (formatted.textCase === 'upper') return 'uppercase'
        if (formatted.textCase === 'lower') return 'lowercase'
        return 'none'
    }

    // Tạo link ép tải xuống cho file ảnh/pdf/video trên Cloudinary (file .docx/.zip mặc định tự tải)
    const getDownloadUrl = (url: string) =>
        url.includes('/image/upload/') || url.includes('/video/upload/')
            ? url.replace('/upload/', '/upload/fl_attachment/')
            : url

    return (
        <div className={`message-row ${isMine ? 'message-row--mine' : 'message-row--other'}`}>
            {!isMine && (
                <div className="message-sender">
                    {message.name}
                </div>
            )}

            <div className="message-bubble">
                {/* Tin nhắn Rich Text */}
                {formatted?.kind === 'rich' && (
                    <p
                        className="message-content"
                        style={{
                            textTransform: getTextTransform(),
                            fontSize: `${formatted.fontSize}px`
                        }}
                    >
                        {renderTextWithLinks(formatted.text)}
                    </p>
                )}

                {/* Tin nhắn Sticker */}
                {formatted?.kind === 'sticker' && (
                    <div className="message-sticker">
                        {formatted.sticker}
                    </div>
                )}

                {/* Tin nhắn Hình ảnh: bấm vào để phóng to ngay tại chỗ */}
                {formatted?.kind === 'image' && (
                    <>
                        <img
                            className="message-image message-image--clickable"
                            src={formatted.url}
                            alt="Hình ảnh"
                            onClick={() => setPreviewOpen(true)}
                        />

                        {previewOpen && (
                            <div
                                className="image-preview-overlay"
                                onClick={() => setPreviewOpen(false)}
                            >
                                <button
                                    type="button"
                                    className="image-preview-close"
                                    onClick={() => setPreviewOpen(false)}
                                >
                                    ×
                                </button>
                                <img
                                    className="image-preview-full"
                                    src={formatted.url}
                                    alt="Xem ảnh phóng to"
                                    onClick={(e) => e.stopPropagation()}
                                />
                            </div>
                        )}
                    </>
                )}

                {/* Tin nhắn Video */}
                {formatted?.kind === 'video' && (
                    <video
                        className="message-video"
                        src={formatted.url}
                        controls
                    />
                )}

                {/* Tin nhắn Tệp đính kèm: bấm tên để mở tab mới, bấm nút bên phải để tải về */}
                {formatted?.kind === 'file' && (
                    <div className="message-file">
                        <a
                            className="message-file__link"
                            href={formatted.url}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <span className="message-file__icon">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                    <polyline points="14 2 14 8 20 8" />
                                    <line x1="16" y1="13" x2="8" y2="13" />
                                    <line x1="16" y1="17" x2="8" y2="17" />
                                </svg>
                            </span>
                            <span className="message-file__info">
                                <span className="message-file__name">
                                    {formatted.fileName}
                                </span>
                                <span className="message-file__hint">
                                    Nhấn để mở tệp
                                </span>
                            </span>
                        </a>

                        <a
                            className="message-file__download"
                            href={getDownloadUrl(formatted.url)}
                            download={formatted.fileName}
                            title="Tải xuống"
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                        </a>
                    </div>
                )}

                {/* Tin nhắn chữ bình thường (có tự nhận diện link) */}
                {!formatted && (
                    <p className="message-content">
                        {renderTextWithLinks(message.mes)}
                    </p>
                )}

                <time className="message-time">
                    {message.createAt}
                </time>
            </div>
        </div>
    )
}

export default MessageBubble