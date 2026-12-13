import type { ChatMessage } from '../messageTypes'
import MessageBubble from './MessageBubble'
import '../messages.css'

// Các dữ liệu cần nhận để hiển thị danh sách tin nhắn
type MessageListProps = {
    messages: ChatMessage[]
    currentUserName: string
    searchKeyword?: string
    activeMatchId?: number | null
}

function MessageList({
    messages,
    currentUserName,
    searchKeyword = '',
    activeMatchId = null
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
                    />
                ))
            )}
        </div>
    )
}

export default MessageList