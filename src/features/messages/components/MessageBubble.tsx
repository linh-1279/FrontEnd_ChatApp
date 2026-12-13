import { Fragment, useState } from 'react'
import type { ReactNode } from 'react'
import type { ChatMessage } from '../messageTypes'
import { getMessagePreview, parseFormattedMessage } from '../messageFormat'
import '../messages.css'

const REACTION_OPTIONS = ['❤️', '👍', '😂', '😮', '😢']

type MessageBubbleProps = {
    message: ChatMessage
    currentUserName: string
    searchKeyword?: string
    isSearchActive?: boolean
    isPinned?: boolean
    reactions?: string[]
    onReply?: (message: ChatMessage) => void
    onPin?: (message: ChatMessage) => void
    onToggleReaction?: (messageId: string | number, emoji: string) => void
}

// Bôi vàng từ khóa đang tìm kiếm trong đoạn chữ
function highlightKeyword(text: string, keyword: string): ReactNode[] {
    if (!keyword) return [text]

    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`(${escaped})`, 'gi')
    const parts = text.split(regex)

    return parts.map((part, index) =>
        part.toLowerCase() === keyword.toLowerCase() ? (
            <mark key={index} className="search-highlight">
                {part}
            </mark>
        ) : (
            <Fragment key={index}>{part}</Fragment>
        )
    )
}

// Tự động biến các đường dẫn http/https trong nội dung thành link bấm được
function renderTextWithLinks(text: string, searchKeyword = ''): ReactNode[] {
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
                    {highlightKeyword(part, searchKeyword)}
                </a>
            )
        }

        return <Fragment key={index}>{highlightKeyword(part, searchKeyword)}</Fragment>
    })
}

// Hiển thị từng đoạn chữ có định dạng **đậm**, *nghiêng*, __gạch chân__, [size=...], [color=...]
function renderFormattedText(text: string, searchKeyword = ''): ReactNode[] {
    const pattern =
        /(\[color=#[0-9a-fA-F]{6}\][\s\S]*?\[\/color\]|\[size=(?:14|18|22)\][\s\S]*?\[\/size\]|\*\*[\s\S]*?\*\*|__[\s\S]*?__|\*[^\s*][^*]*?\*)/g

    const result: ReactNode[] = []
    let lastIndex = 0
    let match: RegExpExecArray | null

    while ((match = pattern.exec(text)) !== null) {
        if (match.index > lastIndex) {
            result.push(
                ...renderTextWithLinks(text.slice(lastIndex, match.index), searchKeyword)
            )
        }

        const token = match[0]

        if (token.startsWith('[color=')) {
            const color = token.slice(7, 14)
            const inner = token.slice(15, -8)
            result.push(
                <span key={match.index} style={{ color }}>
                    {renderFormattedText(inner, searchKeyword)}
                </span>
            )
        } else if (token.startsWith('[size=')) {
            const size = token.slice(6, 8)
            const inner = token.slice(9, -7)
            result.push(
                <span key={match.index} style={{ fontSize: `${size}px` }}>
                    {renderFormattedText(inner, searchKeyword)}
                </span>
            )
        } else if (token.startsWith('**') && token.endsWith('**')) {
            result.push(
                <strong key={match.index}>
                    {renderFormattedText(token.slice(2, -2), searchKeyword)}
                </strong>
            )
        } else if (token.startsWith('__') && token.endsWith('__')) {
            result.push(
                <u key={match.index}>
                    {renderFormattedText(token.slice(2, -2), searchKeyword)}
                </u>
            )
        } else if (token.startsWith('*') && token.endsWith('*')) {
            result.push(
                <em key={match.index}>
                    {renderFormattedText(token.slice(1, -1), searchKeyword)}
                </em>
            )
        }

        lastIndex = pattern.lastIndex
    }

    if (lastIndex < text.length) {
        result.push(...renderTextWithLinks(text.slice(lastIndex), searchKeyword))
    }

    return result
}

function MessageBubble({
    message,
    currentUserName,
    searchKeyword = '',
    isSearchActive = false,
    isPinned = false,
    reactions = [],
    onReply,
    onPin,
    onToggleReaction
}: MessageBubbleProps) {
    const [previewOpen, setPreviewOpen] = useState(false)
    const [copied, setCopied] = useState(false)
    const [showReactions, setShowReactions] = useState(false)

    const isMine = message.name === currentUserName
    const formatted = parseFormattedMessage(message.mes)

    // Tạo link ép tải xuống cho file ảnh/pdf/video trên Cloudinary (file .docx/.zip mặc định tự tải)
    const getDownloadUrl = (url: string) =>
        url.includes('/image/upload/') || url.includes('/video/upload/')
            ? url.replace('/upload/', '/upload/fl_attachment/')
            : url

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(getMessagePreview(message.mes))
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
        } catch {
            // Bỏ qua nếu trình duyệt chặn quyền clipboard
        }
    }

    return (
        <div
            id={`msg-${message.id}`}
            className={`message-row ${isMine ? 'message-row--mine' : 'message-row--other'} ${
                isSearchActive ? 'message-row--search-active' : ''
            }`}
        >
            {!isMine && (
                <div className="message-sender">
                    {message.name}
                </div>
            )}

            <div
                className="message-bubble-wrap"
                onMouseLeave={() => setShowReactions(false)}
            >
                <div className="message-bubble-box">
                    <div className="message-bubble">
                        {/* Khung trích dẫn tin nhắn đang trả lời (nếu có) */}
                        {formatted?.kind === 'rich' && formatted.replyTo && (
                            <div className="message-reply-quote">
                                <span className="message-reply-quote__sender">
                                    {formatted.replyTo.sender}
                                </span>
                                <span className="message-reply-quote__text">
                                    {formatted.replyTo.text}
                                </span>
                            </div>
                        )}

                        {/* Tin nhắn Rich Text */}
                        {formatted?.kind === 'rich' && (
                            <p className="message-content">
                                {renderFormattedText(formatted.text, searchKeyword)}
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
                                            {highlightKeyword(formatted.fileName, searchKeyword)}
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
                                {renderTextWithLinks(message.mes, searchKeyword)}
                            </p>
                        )}

                        <time className="message-time">
                            {message.createAt}
                        </time>
                    </div>

                    {/* Các cảm xúc đã thả dưới bong bóng */}
                    {reactions.length > 0 && (
                        <div className="message-reactions">
                            {reactions.map((emoji) => (
                                <button
                                    key={emoji}
                                    type="button"
                                    className="message-reaction-chip"
                                    title="Nhấn để bỏ cảm xúc"
                                    onClick={() => onToggleReaction?.(message.id, emoji)}
                                >
                                    {emoji}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Thanh thao tác nhanh khi rê chuột vào tin nhắn */}
                <div className="message-actions">
                    {onToggleReaction && (
                        <div className="reaction-picker-wrap">
                            <button
                                type="button"
                                title="Thả cảm xúc"
                                onClick={() => setShowReactions((prev) => !prev)}
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="10" />
                                    <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                                    <line x1="9" y1="9" x2="9.01" y2="9" />
                                    <line x1="15" y1="9" x2="15.01" y2="9" />
                                </svg>
                            </button>

                            {showReactions && (
                                <div className="reaction-picker">
                                    {REACTION_OPTIONS.map((emoji) => (
                                        <button
                                            key={emoji}
                                            type="button"
                                            className={`reaction-picker__item ${
                                                reactions.includes(emoji)
                                                    ? 'reaction-picker__item--active'
                                                    : ''
                                            }`}
                                            onClick={() => {
                                                onToggleReaction(message.id, emoji)
                                                setShowReactions(false)
                                            }}
                                        >
                                            {emoji}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {onReply && (
                        <button
                            type="button"
                            onClick={() => onReply(message)}
                            title="Trả lời"
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="9 17 4 12 9 7" />
                                <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                            </svg>
                        </button>
                    )}
                    {onPin && (
                        <button
                            type="button"
                            className={isPinned ? 'action-icon--pinned' : ''}
                            onClick={() => onPin(message)}
                            title={isPinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="12" y1="17" x2="12" y2="22" />
                                <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z" />
                            </svg>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleCopy}
                        title={copied ? 'Đã sao chép' : 'Sao chép'}
                    >
                        {copied ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                            </svg>
                        )}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default MessageBubble