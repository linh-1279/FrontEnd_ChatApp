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
    hasMore?: boolean
    loadingMore?: boolean
    onLoadMore?: () => void | Promise<void>
}

function ChatWindow({
    messages,
    currentUserName,
    conversationName,
    conversationType,
    members,
    onSendMessage,
    loading,
    error,
    hasMore = false,
    loadingMore = false,
    onLoadMore
}: ChatWindowProps) {
    const historyRef = useRef<HTMLDivElement>(null)
    const prevScrollHeightRef = useRef<number | null>(null)
    const [showSearch, setShowSearch] = useState(false)
    const [searchKeyword, setSearchKeyword] = useState('')
    const [activeMatchIndex, setActiveMatchIndex] = useState(0)

    // Khi đổi sang cuộc trò chuyện khác thì đóng thanh tìm kiếm
    useEffect(() => {
        setShowSearch(false)
        setSearchKeyword('')
        setActiveMatchIndex(0)
        prevScrollHeightRef.current = null
    }, [conversationName])

    // Tìm danh sách ID các tin nhắn khớp từ khóa (giữ nguyên toàn bộ mạch chat)
    const keyword = searchKeyword.trim()
    const lowerKeyword = keyword.toLowerCase()
    const matchedIds = lowerKeyword
        ? messages
              .filter((msg) =>
                  getMessagePreview(msg.mes).toLowerCase().includes(lowerKeyword)
              )
              .map((msg) => msg.id)
        : []

    // Khi đổi từ khóa, mặc định nhảy tới kết quả mới nhất
    useEffect(() => {
        if (matchedIds.length > 0) {
            setActiveMatchIndex(matchedIds.length - 1)
        } else {
            setActiveMatchIndex(0)
        }
    }, [lowerKeyword, matchedIds.length])

    const activeMatchId =
        matchedIds.length > 0 ? matchedIds[activeMatchIndex] : null

    // Cuộn tới tin nhắn đang được chọn trong kết quả tìm kiếm
    useEffect(() => {
        if (activeMatchId === null) return
        const target = document.getElementById(`msg-${activeMatchId}`)
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, [activeMatchId])

    // Giữ nguyên vị trí khi tải tin cũ, còn bình thường thì cuộn xuống tin mới nhất
    useEffect(() => {
        const container = historyRef.current
        if (!container || lowerKeyword) return

        if (prevScrollHeightRef.current !== null) {
            container.scrollTop =
                container.scrollHeight - prevScrollHeightRef.current
            prevScrollHeightRef.current = null
        } else {
            container.scrollTop = container.scrollHeight
        }
    }, [messages, lowerKeyword])

    const handleLoadMoreClick = async () => {
        if (!onLoadMore || loadingMore || !historyRef.current) return
        prevScrollHeightRef.current = historyRef.current.scrollHeight
        await onLoadMore()
    }

    const handlePrevMatch = () => {
        if (matchedIds.length === 0) return
        setActiveMatchIndex((prev) =>
            prev <= 0 ? matchedIds.length - 1 : prev - 1
        )
    }

    const handleNextMatch = () => {
        if (matchedIds.length === 0) return
        setActiveMatchIndex((prev) =>
            prev >= matchedIds.length - 1 ? 0 : prev + 1
        )
    }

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

                {/* Nút tìm kiếm hoặc ô tìm kiếm nằm gọn ngay trong Header */}
                <div className="chat-window__actions">
                    {showSearch ? (
                        <div className="chat-window__search-bar">
                            <svg className="search-bar__icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                            <input
                                type="text"
                                autoFocus
                                spellCheck={false}
                                placeholder="Tìm tin nhắn..."
                                value={searchKeyword}
                                onChange={(e) => setSearchKeyword(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                        setShowSearch(false)
                                        setSearchKeyword('')
                                    } else if (e.key === 'Enter' && matchedIds.length > 0) {
                                        e.preventDefault()
                                        handlePrevMatch()
                                    }
                                }}
                            />
                            {keyword && (
                                <>
                                    <span className="chat-window__search-count">
                                        {matchedIds.length > 0
                                            ? `${activeMatchIndex + 1}/${matchedIds.length}`
                                            : '0/0'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handlePrevMatch}
                                        disabled={matchedIds.length === 0}
                                        title="Kết quả trước"
                                    >
                                        ↑
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleNextMatch}
                                        disabled={matchedIds.length === 0}
                                        title="Kết quả tiếp theo"
                                    >
                                        ↓
                                    </button>
                                </>
                            )}
                            <button
                                type="button"
                                className="search-bar__close-text"
                                onClick={() => {
                                    setShowSearch(false)
                                    setSearchKeyword('')
                                }}
                                title="Đóng tìm kiếm"
                            >
                                Đóng
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            aria-label="Tìm kiếm tin nhắn"
                            title="Tìm kiếm tin nhắn"
                            onClick={() => setShowSearch(true)}
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                        </button>
                    )}
                </div>
            </header>

            {/* Khu vực hiển thị tin nhắn */}
            <div className="chat-window__history" ref={historyRef}>
                {hasMore && onLoadMore && !loading && (
                    <div className="load-more-wrap">
                        <button
                            type="button"
                            className="load-more-btn"
                            onClick={handleLoadMoreClick}
                            disabled={loadingMore}
                        >
                            {loadingMore ? 'Đang tải...' : 'Xem tin nhắn cũ hơn'}
                        </button>
                    </div>
                )}

                <MessageStatus loading={loading} error={error} />

                <MessageList
                    messages={messages}
                    currentUserName={currentUserName}
                    searchKeyword={keyword}
                    activeMatchId={activeMatchId}
                />
            </div>

            {/* Khu vực nhập tin nhắn */}
            <MessageInput onSend={onSendMessage} />
        </section>
    )
}

export default ChatWindow