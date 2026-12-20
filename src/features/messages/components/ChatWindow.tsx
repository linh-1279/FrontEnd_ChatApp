import { useEffect, useRef, useState } from 'react'
import MessageInput from './MessageInput'
import type { ChatMessage, ChatMessageType } from '../messageTypes'
import { getMessagePreview } from '../messageFormat'
import type { ReplyPreview } from '../messageFormat'
import { checkUserOnline } from '../../../services/chatService'
import MessageList from './MessageList'
import MessageStatus from './MessageStatus'
import '../messages.css'

type PinnedMessage = {
    id: number
    sender: string
    text: string
}

type ChatWindowProps = {
    messages: ChatMessage[]
    currentUserName: string
    conversationName: string
    conversationType?: ChatMessageType
    members?: string[]
    roomOwner?: string
    onLeaveGroup?: () => Promise<void>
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
    roomOwner,
    onLeaveGroup,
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
    const [isOnline, setIsOnline] = useState<boolean | null>(null)
    const [replyTarget, setReplyTarget] = useState<ReplyPreview | null>(null)
    const [pinnedMessage, setPinnedMessage] = useState<PinnedMessage | null>(null)
    const [reactions, setReactions] = useState<Record<string, string[]>>({})
    const [showLeaveModal, setShowLeaveModal] = useState(false)
    const [leavingGroup, setLeavingGroup] = useState(false)
    const [leaveError, setLeaveError] = useState<string | null>(null)

    const pinStorageKey = `pinned_${currentUserName}_${conversationType ?? 0}_${conversationName}`
    const reactionStorageKey = `reactions_${currentUserName}_${conversationType ?? 0}_${conversationName}`

    // Khi đổi sang cuộc trò chuyện khác thì đặt lại tìm kiếm, trả lời và đọc tin đã ghim / cảm xúc
    useEffect(() => {
        setShowSearch(false)
        setSearchKeyword('')
        setActiveMatchIndex(0)
        setReplyTarget(null)
        setShowLeaveModal(false)
        setLeavingGroup(false)
        setLeaveError(null)
        prevScrollHeightRef.current = null

        try {
            const saved = localStorage.getItem(pinStorageKey)
            setPinnedMessage(saved ? (JSON.parse(saved) as PinnedMessage) : null)
        } catch {
            setPinnedMessage(null)
        }

        try {
            const savedReactions = localStorage.getItem(reactionStorageKey)
            setReactions(savedReactions ? JSON.parse(savedReactions) : {})
        } catch {
            setReactions({})
        }
    }, [conversationName, pinStorageKey, reactionStorageKey])

    // Kiểm tra trạng thái Online/Offline cho cuộc trò chuyện 1-1
    useEffect(() => {
        if (conversationType !== 0 || !conversationName) {
            setIsOnline(null)
            return
        }

        let cancelled = false

        const fetchOnlineStatus = async () => {
            const online = await checkUserOnline(conversationName)
            if (!cancelled) {
                setIsOnline(online)
            }
        }

        setIsOnline(null)
        fetchOnlineStatus()

        const timer = setInterval(fetchOnlineStatus, 30000)

        return () => {
            cancelled = true
            clearInterval(timer)
        }
    }, [conversationName, conversationType])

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

    const handleReplyMessage = (message: ChatMessage) => {
        setReplyTarget({
            sender: message.name,
            text: getMessagePreview(message.mes)
        })
    }

    const handleTogglePin = (message: ChatMessage) => {
        if (pinnedMessage?.id === message.id) {
            setPinnedMessage(null)
            localStorage.removeItem(pinStorageKey)
            return
        }

        const nextPinned: PinnedMessage = {
            id: message.id,
            sender: message.name,
            text: getMessagePreview(message.mes)
        }
        setPinnedMessage(nextPinned)
        localStorage.setItem(pinStorageKey, JSON.stringify(nextPinned))
    }

    const handleToggleReaction = (messageId: string | number, emoji: string) => {
        const key = String(messageId)
        setReactions((prev) => {
            const current = prev[key] || []
            const exists = current.includes(emoji)
            const updatedList = exists
                ? current.filter((item) => item !== emoji)
                : [...current, emoji]

            const next = { ...prev }
            if (updatedList.length === 0) {
                delete next[key]
            } else {
                next[key] = updatedList
            }

            localStorage.setItem(reactionStorageKey, JSON.stringify(next))
            return next
        })
    }

    const handleUnpin = () => {
        setPinnedMessage(null)
        localStorage.removeItem(pinStorageKey)
    }

    const handleScrollToPinned = () => {
        if (!pinnedMessage) return
        const target = document.getElementById(`msg-${pinnedMessage.id}`)
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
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

    const isRoomOwner =
        conversationType === 1 &&
        Boolean(
            roomOwner &&
                currentUserName &&
                roomOwner.trim().toLowerCase() ===
                    currentUserName.trim().toLowerCase()
        )

    const handleConfirmLeaveGroup = async () => {
        if (!onLeaveGroup || leavingGroup) return

        setLeavingGroup(true)
        setLeaveError(null)
        try {
            await onLeaveGroup()
            setShowLeaveModal(false)
        } catch (err) {
            setLeaveError(
                err instanceof Error ? err.message : 'Không thể rời nhóm chat'
            )
        } finally {
            setLeavingGroup(false)
        }
    }

    // Hiển thị tiêu đề phụ phù hợp với chat cá nhân (Online/Offline) hay nhóm chat
    const conversationSubtitle =
        conversationType === 1
            ? `${
                  members && members.length > 0
                      ? `Nhóm chat • ${members.length + 1} thành viên`
                      : 'Nhóm chat'
              }${isRoomOwner ? ' • Chủ phòng' : ''}`
            : conversationType === 0
              ? isOnline === true
                  ? 'Đang hoạt động'
                  : isOnline === false
                    ? 'Ngoại tuyến'
                    : 'Cuộc trò chuyện cá nhân'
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

                        {conversationType === 0 && isOnline !== null && (
                            <span
                                className={`online-dot ${
                                    isOnline
                                        ? 'online-dot--active'
                                        : 'online-dot--offline'
                                }`}
                            />
                        )}
                    </div>

                    <div className="chat-window__user-info">
                        <h2>{conversationName}</h2>
                        <span
                            className={
                                conversationType === 0 && isOnline === true
                                    ? 'status-text--online'
                                    : ''
                            }
                        >
                            {conversationSubtitle}
                        </span>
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

                    {conversationType === 1 && onLeaveGroup && (
                        <button
                            type="button"
                            className={`chat-window__leave-btn ${
                                isRoomOwner
                                    ? 'chat-window__leave-btn--disabled'
                                    : ''
                            }`}
                            disabled={isRoomOwner || leavingGroup}
                            title={
                                isRoomOwner
                                    ? 'Chủ phòng không thể rời nhóm'
                                    : 'Rời nhóm chat'
                            }
                            aria-label={
                                isRoomOwner
                                    ? 'Chủ phòng không thể rời nhóm'
                                    : 'Rời nhóm chat'
                            }
                            onClick={() => {
                                setLeaveError(null)
                                setShowLeaveModal(true)
                            }}
                        >
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                <polyline points="16 17 21 12 16 7" />
                                <line x1="21" y1="12" x2="9" y2="12" />
                            </svg>
                            <span>Rời nhóm</span>
                        </button>
                    )}
                </div>
            </header>

            {/* Popup xác nhận rời nhóm chat */}
            {showLeaveModal && (
                <div
                    className="leave-group-modal__backdrop"
                    onClick={() => {
                        if (!leavingGroup) setShowLeaveModal(false)
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Escape' && !leavingGroup) {
                            setShowLeaveModal(false)
                        }
                    }}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="leave-group-modal-title"
                >
                    <div
                        className="leave-group-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3
                            id="leave-group-modal-title"
                            className="leave-group-modal__title"
                        >
                            Rời nhóm chat?
                        </h3>
                        <p className="leave-group-modal__desc">
                            Bạn có chắc chắn muốn rời khỏi nhóm{' '}
                            <strong>{conversationName}</strong>? Bạn sẽ không
                            còn thấy nhóm này trong danh sách hội thoại.
                        </p>
                        {leaveError && (
                            <p className="leave-group-modal__error">
                                {leaveError}
                            </p>
                        )}
                        <div className="leave-group-modal__actions">
                            <button
                                type="button"
                                className="leave-group-modal__btn leave-group-modal__btn--cancel"
                                disabled={leavingGroup}
                                onClick={() => setShowLeaveModal(false)}
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                className="leave-group-modal__btn leave-group-modal__btn--danger"
                                disabled={leavingGroup}
                                onClick={handleConfirmLeaveGroup}
                            >
                                {leavingGroup ? 'Đang rời...' : 'Rời nhóm'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Thanh tin nhắn đã ghim ngay dưới Header */}
            {pinnedMessage && (
                <div className="pinned-banner">
                    <button
                        type="button"
                        className="pinned-banner__content"
                        onClick={handleScrollToPinned}
                        title="Nhấn để đi tới tin nhắn đã ghim"
                    >
                        <span className="pinned-banner__label">Tin nhắn đã ghim</span>
                        <span className="pinned-banner__text">
                            <strong>{pinnedMessage.sender}:</strong> {pinnedMessage.text}
                        </span>
                    </button>
                    <button
                        type="button"
                        className="pinned-banner__close"
                        onClick={handleUnpin}
                        title="Bỏ ghim"
                    >
                        ×
                    </button>
                </div>
            )}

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
                    pinnedMessageId={pinnedMessage?.id ?? null}
                    reactions={reactions}
                    onReply={handleReplyMessage}
                    onPin={handleTogglePin}
                    onToggleReaction={handleToggleReaction}
                />
            </div>

            {/* Khu vực nhập tin nhắn */}
            <MessageInput
                onSend={onSendMessage}
                replyTo={replyTarget}
                onCancelReply={() => setReplyTarget(null)}
            />
        </section>
    )
}

export default ChatWindow