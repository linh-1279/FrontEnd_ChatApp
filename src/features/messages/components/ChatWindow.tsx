import { useEffect, useRef, useState } from 'react'
import MessageInput from './MessageInput'
import type { ChatMessage, ChatMessageType } from '../messageTypes'
import { getMessagePreview } from '../messageFormat'
import MessageList from './MessageList'
import MessageStatus from './MessageStatus'
import '../messages.css'

type ChatWindowProps = {
    messages: ChatMessage[]
    currentUserName: string
    conversationName: string
    conversationType?: ChatMessageType
    members?: string[]
    onSendMessage: (content: string) => void | Promise<void>
    loading: boolean
    error: string | null
}

function ChatWindow({
    messages,
    currentUserName,
    conversationName,
    conversationType,
    members,
    onSendMessage,
    loading,
    error
}: ChatWindowProps) {
    const historyRef = useRef<HTMLDivElement>(null)
    const [showSearch, setShowSearch] = useState(false)
    const [searchKeyword, setSearchKeyword] = useState('')

    // Khi đổi sang cuộc trò chuyện khác thì đóng thanh tìm kiếm
    useEffect(() => {
        setShowSearch(false)
        setSearchKeyword('')
    }, [conversationName])

    // Lọc tin nhắn nếu người dùng đang gõ từ khóa tìm kiếm
    const keyword = searchKeyword.trim().toLowerCase()
    const visibleMessages = keyword
        ? messages.filter((msg) =>
              getMessagePreview(msg.mes).toLowerCase().includes(keyword)
          )
        : messages

    // Tự động cuộn xuống tin nhắn mới nhất khi không đang tìm kiếm
    useEffect(() => {
        if (!keyword && historyRef.current) {
            historyRef.current.scrollTop = historyRef.current.scrollHeight
        }
    }, [messages, keyword])

    // Hiển thị tiêu đề phụ phù hợp với chat cá nhân hay nhóm chat
    const conversationSubtitle =
        conversationType === 1
            ? members && members.length > 0
                ? `Nhóm chat • ${members.length + 1} thành viên`
                : 'Nhóm chat'
            : conversationType === 0
              ? 'Cuộc trò chuyện cá nhân'
              : 'Cuộc trò chuyện'

    return (
        <section className="chat-window">
            {/* Header cuộc trò chuyện */}
            <header className="chat-window__header">
                <div className="chat-window__user">
                    <div className="chat-window__avatar">
                        {conversationType === 1
                            ? '👥'
                            : conversationName.charAt(0).toUpperCase()}
                    </div>

                    <div className="chat-window__user-info">
                        <h2>{conversationName}</h2>
                        <span>{conversationSubtitle}</span>
                    </div>
                </div>

                {/* Nút tìm kiếm tin nhắn */}
                <div className="chat-window__actions">
                    <button
                        type="button"
                        className={showSearch ? 'action-btn--active' : ''}
                        aria-label="Tìm kiếm tin nhắn"
                        title="Tìm kiếm tin nhắn"
                        onClick={() => {
                            setShowSearch((prev) => !prev)
                            setSearchKeyword('')
                        }}
                    >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                    </button>
                </div>
            </header>

            {/* Thanh tìm kiếm tin nhắn */}
            {showSearch && (
                <div className="chat-window__search-bar">
                    <input
                        type="text"
                        placeholder="Tìm kiếm tin nhắn trong cuộc trò chuyện..."
                        value={searchKeyword}
                        onChange={(e) => setSearchKeyword(e.target.value)}
                    />
                    {keyword && (
                        <span className="chat-window__search-count">
                            {visibleMessages.length} kết quả
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            setShowSearch(false)
                            setSearchKeyword('')
                        }}
                    >
                        Đóng
                    </button>
                </div>
            )}

            {/* Khu vực hiển thị tin nhắn */}
            <div className="chat-window__history" ref={historyRef}>
                <MessageStatus loading={loading} error={error} />

                <MessageList
                    messages={visibleMessages}
                    currentUserName={currentUserName}
                />
            </div>

            {/* Khu vực nhập tin nhắn */}
            <MessageInput onSend={onSendMessage} />
        </section>
    )
}

export default ChatWindow