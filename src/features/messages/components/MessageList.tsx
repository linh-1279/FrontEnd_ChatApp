import type { ChatMessage } from '../messageTypes'
import MessageBubble from './MessageBubble'
import '../messages.css'

// Các dữ liệu cần nhận để hiển thị danh sách tin nhắn
type MessageListProps = {
    messages: ChatMessage[]
    currentUserName: string
    searchKeyword?: string
    activeMatchId?: number | null
    pinnedMessageId?: number | null
    onReply?: (message: ChatMessage) => void
    onPin?: (message: ChatMessage) => void
}

function MessageList({
    messages,
    currentUserName,
    searchKeyword = '',
    activeMatchId = null,
    pinnedMessageId = null,
    onReply,
    onPin
}: MessageListProps) {
    return (
        <div className="message-list">
            {messages.length === 0 ? (
                <p>Chưa có tin nhắn</p>
            ) : (
                messages.map((message) => (
                    <MessageBubble
                        key={message.id}
                        message={message}
                        currentUserName={currentUserName}
                        searchKeyword={searchKeyword}
                        isSearchActive={message.id === activeMatchId}
                        isPinned={message.id === pinnedMessageId}
                        onReply={onReply}
                        onPin={onPin}
                    />
                ))
            )}
        </div>
    )
}

export default MessageList