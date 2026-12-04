import { useState } from 'react'
import '../messages.css'

type MessageInputProps = {
    onSend: (content: string) => void | Promise<void>
}

function MessageInput({ onSend }: MessageInputProps) {

    const [message, setMessage] = useState('')
    const [sending, setSending] = useState(false)

const handleSend = async () => {
    const content = message.trim()

    if (!content || sending) return

    setSending(true)

    try {
        await onSend(content)
        setMessage('')
    } catch {
        // giu lai noi dung neu gui that bai
    } finally {
        setSending(false)
    }
}

    return (
        <div className="chat-window__composer">
            <div className="chat-window__toolbar">
                <button type="button" aria-label="Biểu tượng cảm xúc"></button>
                <button type="button" aria-label="Hình ảnh">▧</button>
                <button type="button" aria-label="Đính kèm"></button>
                <button type="button" aria-label="Định dạng">A</button>
                <button type="button" aria-label="Thêm">•••</button>
            </div>

            <div className="chat-window__input-row">
    <textarea
        placeholder="Nhập tin nhắn..."
        rows={1}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        disabled={sending}
        onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                handleSend()
            }
        }}
    />

    <button
        type="button"
        className="chat-window__send-button"
        onClick={handleSend}
        disabled={sending || !message.trim()}
        >
            {sending ? 'Đang gửi...' : 'Gửi'}
    </button>
</div>
        </div>
    )
}

export default MessageInput