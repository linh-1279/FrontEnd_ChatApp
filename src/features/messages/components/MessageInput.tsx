import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
    encodeFormattedMessage,
    RICH_TEXT_COLORS,
    STICKER_LIST
} from '../messageFormat'
import type { ReplyPreview } from '../messageFormat'
import { uploadMediaFile } from '../../../services/mediaService'
import '../messages.css'

type MessageInputProps = {
    onSend: (content: string) => void | Promise<void>
    replyTo?: ReplyPreview | null
    onCancelReply?: () => void
}

// Chuyển màu rgb(...) của trình duyệt sang dạng #rrggbb
function toHexColor(raw: string): string | null {
    const value = raw.trim().toLowerCase()
    if (!value) return null

    if (value.startsWith('#') && value.length === 7) {
        return value
    }

    const match = value.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    if (!match) return null

    const toHex = (num: string) => Number(num).toString(16).padStart(2, '0')
    return `#${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`
}

// Đọc nội dung từ vùng contentEditable thành chuỗi có thẻ định dạng
function readEditorText(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
        return node.textContent ?? ''
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
        return ''
    }

    const el = node as HTMLElement
    const tag = el.tagName

    if (tag === 'BR') {
        return '\n'
    }

    let inner = ''
    el.childNodes.forEach((child) => {
        inner += readEditorText(child)
    })

    if ((tag === 'DIV' || tag === 'P') && inner) {
        return `${inner}\n`
    }

    if (tag === 'B' || tag === 'STRONG') {
        return inner ? `**${inner}**` : ''
    }

    if (tag === 'I' || tag === 'EM') {
        return inner ? `*${inner}*` : ''
    }

    if (tag === 'U') {
        return inner ? `__${inner}__` : ''
    }

    let result = inner

    const sizeAttr = el.getAttribute('size')
    if (sizeAttr === '4') result = `[size=18]${result}[/size]`
    else if (sizeAttr === '5') result = `[size=22]${result}[/size]`

    const rawColor = el.getAttribute('color') || el.style.color
    const hexColor = rawColor ? toHexColor(rawColor) : null
    if (hexColor && result) {
        result = `[color=${hexColor}]${result}[/color]`
    }

    return result
}

function MessageInput({ onSend, replyTo = null, onCancelReply }: MessageInputProps) {
    const [hasText, setHasText] = useState(false)
    const [sending, setSending] = useState(false)
    const [uploadError, setUploadError] = useState('')

    // Trạng thái sáng nút định dạng tại vị trí con trỏ / vùng bôi đen
    const [activeBold, setActiveBold] = useState(false)
    const [activeItalic, setActiveItalic] = useState(false)
    const [activeUnderline, setActiveUnderline] = useState(false)
    const [activeSize, setActiveSize] = useState<'3' | '4' | '5'>('3')
    const [activeColor, setActiveColor] = useState('#111827')

    // Chỉ mở 1 bảng phụ tại một thời điểm: bảng Sticker hoặc bảng Rich Text
    const [openPanel, setOpenPanel] = useState<'none' | 'sticker' | 'richtext'>('none')

    const editorRef = useRef<HTMLDivElement>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)
    const [pickKind, setPickKind] = useState<'image' | 'video' | 'file'>('image')

    // Khi bấm "Trả lời" thì tự đưa con trỏ vào ô nhập
    useEffect(() => {
        if (replyTo) {
            editorRef.current?.focus()
        }
    }, [replyTo])

    // Cập nhật trạng thái nút đang bật dựa trên vị trí con trỏ trong ô nhập
    const syncActiveFormats = () => {
        const editor = editorRef.current
        const sel = window.getSelection()
        if (!editor || !sel || !sel.anchorNode || !editor.contains(sel.anchorNode)) {
            return
        }

        setActiveBold(document.queryCommandState('bold'))
        setActiveItalic(document.queryCommandState('italic'))
        setActiveUnderline(document.queryCommandState('underline'))

        const currentSize = document.queryCommandValue('fontSize')
        if (currentSize === '4' || currentSize === '5') {
            setActiveSize(currentSize)
        } else {
            setActiveSize('3')
        }

        const rawColor = document.queryCommandValue('foreColor')
        const hex = rawColor ? toHexColor(rawColor) : null
        setActiveColor(hex ?? '#111827')
    }

    useEffect(() => {
        document.addEventListener('selectionchange', syncActiveFormats)
        return () => document.removeEventListener('selectionchange', syncActiveFormats)
    }, [])

    const togglePanel = (target: 'sticker' | 'richtext') => {
        setOpenPanel((prev) => (prev === target ? 'none' : target))
    }

    // Áp dụng định dạng cho phần chữ đang bôi đen (hoặc từ vị trí con trỏ trở đi)
    const applyFormat = (command: string, value?: string) => {
        const editor = editorRef.current
        if (!editor || sending) return

        editor.focus()
        document.execCommand('styleWithCSS', false, 'false')
        document.execCommand(command, false, value)
        setHasText(Boolean(editor.innerText.trim()))
        syncActiveFormats()
    }

    // Xóa toàn bộ định dạng của đoạn chữ đang bôi đen
    const clearFormat = () => {
        const editor = editorRef.current
        if (!editor || sending) return

        editor.focus()
        document.execCommand('removeFormat', false)
        syncActiveFormats()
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

    // Gửi tin nhắn chữ (kèm định dạng Rich Text hoặc trích dẫn Reply nếu có)
    const handleSendText = async () => {
        const editor = editorRef.current
        if (!editor || sending) return

        const content = readEditorText(editor).trim()
        if (!content) return

        const hasInlineFormat =
            content.includes('**') ||
            content.includes('__') ||
            content.includes('[color=') ||
            content.includes('[size=') ||
            /\*[^\s*][^*]*?\*/.test(content)

        setSending(true)
        setUploadError('')
        try {
            const payload =
                hasInlineFormat || replyTo
                    ? encodeFormattedMessage({
                          kind: 'rich',
                          text: content,
                          ...(replyTo ? { replyTo } : {})
                      })
                    : content

            await onSend(payload)
            editor.innerHTML = ''
            setHasText(false)
            onCancelReply?.()
            syncActiveFormats()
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

    return (
        <div className="chat-window__composer">
            <input
                ref={fileInputRef}
                type="file"
                style={{ display: 'none' }}
                onChange={handleSelectFile}
            />

            {uploadError && (
                <p className="composer-error">{uploadError}</p>
            )}

            {/* Thanh hiển thị tin nhắn đang trả lời */}
            {replyTo && (
                <div className="reply-preview-bar">
                    <div className="reply-preview-bar__info">
                        <span className="reply-preview-bar__title">
                            Đang trả lời <strong>{replyTo.sender}</strong>
                        </span>
                        <span className="reply-preview-bar__text">
                            {replyTo.text}
                        </span>
                    </div>
                    <button
                        type="button"
                        className="reply-preview-bar__close"
                        onClick={onCancelReply}
                        title="Hủy trả lời"
                    >
                        ×
                    </button>
                </div>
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

            {/* Thanh định dạng Rich Text kiểu Zalo (chỉ hiện khi bấm nút A) */}
            {openPanel === 'richtext' && (
                <div className="richtext-bar">
                    <button
                        type="button"
                        className={activeBold ? 'toolbar-btn--active' : ''}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyFormat('bold')}
                        title="In đậm"
                    >
                        <strong>B</strong>
                    </button>

                    <button
                        type="button"
                        className={activeItalic ? 'toolbar-btn--active' : ''}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyFormat('italic')}
                        title="In nghiêng"
                    >
                        <em>I</em>
                    </button>

                    <button
                        type="button"
                        className={activeUnderline ? 'toolbar-btn--active' : ''}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyFormat('underline')}
                        title="Gạch chân"
                    >
                        <u>U</u>
                    </button>

                    <span className="richtext-divider" />

                    {/* 3 nút cỡ chữ chỉ áp dụng cho vùng bôi đen */}
                    <button
                        type="button"
                        className={activeSize === '3' ? 'toolbar-btn--active' : ''}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyFormat('fontSize', '3')}
                        title="Cỡ chữ nhỏ (14px)"
                    >
                        14px
                    </button>

                    <button
                        type="button"
                        className={activeSize === '4' ? 'toolbar-btn--active' : ''}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyFormat('fontSize', '4')}
                        title="Cỡ chữ vừa (18px)"
                    >
                        18px
                    </button>

                    <button
                        type="button"
                        className={activeSize === '5' ? 'toolbar-btn--active' : ''}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyFormat('fontSize', '5')}
                        title="Cỡ chữ lớn (22px)"
                    >
                        22px
                    </button>

                    <span className="richtext-divider" />

                    {/* 6 màu chữ cơ bản (có màu Đen mặc định) */}
                    <div className="richtext-colors">
                        {RICH_TEXT_COLORS.map((item) => (
                            <button
                                key={item.value}
                                type="button"
                                className={`richtext-color ${
                                    activeColor === item.value ? 'richtext-color--active' : ''
                                }`}
                                style={{ backgroundColor: item.value }}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => applyFormat('foreColor', item.value)}
                                title={item.label}
                            />
                        ))}
                    </div>

                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={clearFormat}
                        title="Xóa định dạng"
                    >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 20H7L3 16c-.8-.8-.8-2 0-2.8L13.4 2.8c.8-.8 2-.8 2.8 0L21.2 7.8c.8.8.8 2 0 2.8L12 20" />
                            <path d="M7 11l6 6" />
                        </svg>
                    </button>
                </div>
            )}

            {/* Thanh công cụ gọn kiểu Zalo */}
            <div className="chat-window__toolbar">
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

                <button
                    type="button"
                    className={openPanel === 'richtext' ? 'toolbar-btn--active' : ''}
                    onClick={() => togglePanel('richtext')}
                    title="Định dạng chữ (Rich Text)"
                >
                    A
                </button>
            </div>

            {/* Ô nhập nội dung trực quan (WYSIWYG) và nút Gửi */}
            <div className="chat-window__input-row">
                <div
                    ref={editorRef}
                    className="chat-window__editor"
                    contentEditable={!sending}
                    suppressContentEditableWarning
                    spellCheck={false}
                    data-placeholder="Nhập tin nhắn..."
                    onInput={() => {
                        setHasText(Boolean(editorRef.current?.innerText.trim()))
                        syncActiveFormats()
                    }}
                    onKeyUp={syncActiveFormats}
                    onMouseUp={syncActiveFormats}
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
                    disabled={sending || !hasText}
                >
                    {sending ? 'Đang gửi...' : 'Gửi'}
                </button>
            </div>
        </div>
    )
}

export default MessageInput