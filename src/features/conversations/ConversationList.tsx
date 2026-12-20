import { useMemo, useState } from 'react'

import type { Conversation } from './conversationSlice'
import ConversationItem from './components/ConversationItem'
import NewConversationModal from './components/NewConversationModal'
import UserMenu from './components/UserMenu'
import './conversations.css'

type FilterTab = 'all' | 'people' | 'room'

type ConversationListProps = {
    conversations: Conversation[]
    selectedId: number | null
    onSelectConversation: (id: number) => void
    loading: boolean
    error: string | null
    currentUserName?: string
    currentUserEmail?: string
    onOpenProfile?: () => void
    onLogout?: () => Promise<void> | void
    onAddFriend?: (username: string) => Promise<void>
    onCreateGroup?: (groupName: string, members: string[]) => Promise<void>
    onJoinGroup?: (groupName: string) => Promise<void>
}

function ConversationList({
    conversations,
    selectedId,
    onSelectConversation,
    loading,
    error,
    currentUserName = '',
    currentUserEmail,
    onOpenProfile,
    onLogout,
    onAddFriend,
    onCreateGroup,
    onJoinGroup
}: ConversationListProps) {
    const [searchText, setSearchText] = useState('')
    const [activeTab, setActiveTab] = useState<FilterTab>('all')
    const [isNewModalOpen, setIsNewModalOpen] = useState(false)

    // Chuẩn hóa danh sách riêng cho tài khoản hiện tại: bỏ trùng, loại chính mình, sắp xếp mới nhất lên đầu
    const accountConversations = useMemo(() => {
        const normalizedSelf = currentUserName.trim().toLowerCase()
        const seen = new Set<string>()
        const cleanList: Conversation[] = []

        for (const conversation of conversations) {
            const trimmedName = conversation.name.trim()
            if (!trimmedName) continue

            if (
                conversation.type === 0 &&
                normalizedSelf &&
                trimmedName.toLowerCase() === normalizedSelf
            ) {
                continue
            }

            const key = `${conversation.type}:${trimmedName.toLowerCase()}`
            if (seen.has(key)) continue
            seen.add(key)

            cleanList.push({
                ...conversation,
                name: trimmedName
            })
        }

        return cleanList.sort((a, b) => {
            if (a.lastMessageTime && b.lastMessageTime) {
                return b.lastMessageTime.localeCompare(a.lastMessageTime)
            }
            if (a.lastMessageTime) return -1
            if (b.lastMessageTime) return 1
            return 0
        })
    }, [conversations, currentUserName])

    // Đếm số lượng theo từng tab
    const tabCounts = useMemo(() => {
        let people = 0
        let room = 0
        for (const item of accountConversations) {
            if (item.type === 1) room += 1
            else people += 1
        }
        return {
            all: accountConversations.length,
            people,
            room
        }
    }, [accountConversations])

    // Lọc danh sách theo tab (Tất cả / Cá nhân / Nhóm) và từ khóa tìm kiếm
    const normalizedKeyword = searchText.trim().toLowerCase()
    const filteredConversations = useMemo(
        () =>
            accountConversations.filter((conversation) => {
                if (activeTab === 'people' && conversation.type !== 0) {
                    return false
                }
                if (activeTab === 'room' && conversation.type !== 1) {
                    return false
                }

                if (!normalizedKeyword) return true
                return conversation.name
                    .toLowerCase()
                    .includes(normalizedKeyword)
            }),
        [accountConversations, activeTab, normalizedKeyword]
    )

    return (
        <aside className="conversation-sidebar">
            {/* Header: menu tài khoản và nút dấu + để kết bạn / tạo nhóm chat */}
            <header className="conversation-sidebar__header">
                <div className="conversation-sidebar__user">
                    <UserMenu
                        currentUserName={currentUserName}
                        currentUserEmail={currentUserEmail}
                        onOpenProfile={onOpenProfile}
                        onLogout={onLogout}
                        onBeforeOpen={() => setIsNewModalOpen(false)}
                    />
                    <h2 className="conversation-sidebar__title">Tin nhắn</h2>
                </div>

                <button
                    type="button"
                    className="conversation-sidebar__new-btn"
                    aria-label="Kết bạn hoặc tạo nhóm chat"
                    title="Kết bạn / Tạo nhóm chat"
                    onClick={() => setIsNewModalOpen(true)}
                >
                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                </button>
            </header>

            {/* Thanh tìm kiếm */}
            <div className="conversation-sidebar__search">
                <input
                    type="text"
                    placeholder="Tìm kiếm cuộc trò chuyện..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    className="conversation-sidebar__search-input"
                />
            </div>

            {/* Tab lọc: Tất cả / Cá nhân / Nhóm */}
            <div className="conversation-sidebar__tabs">
                <button
                    type="button"
                    className={`conversation-sidebar__tab ${
                        activeTab === 'all'
                            ? 'conversation-sidebar__tab--active'
                            : ''
                    }`}
                    onClick={() => setActiveTab('all')}
                >
                    Tất cả ({tabCounts.all})
                </button>
                <button
                    type="button"
                    className={`conversation-sidebar__tab ${
                        activeTab === 'people'
                            ? 'conversation-sidebar__tab--active'
                            : ''
                    }`}
                    onClick={() => setActiveTab('people')}
                >
                    Cá nhân ({tabCounts.people})
                </button>
                <button
                    type="button"
                    className={`conversation-sidebar__tab ${
                        activeTab === 'room'
                            ? 'conversation-sidebar__tab--active'
                            : ''
                    }`}
                    onClick={() => setActiveTab('room')}
                >
                    Nhóm ({tabCounts.room})
                </button>
            </div>

            {/* Danh sách cuộc trò chuyện */}
            <div className="conversation-sidebar__list">
                {/* Trạng thái tải khi chưa có dữ liệu */}
                {loading && accountConversations.length === 0 && (
                    <p className="conversation-sidebar__status">
                        Đang tải danh sách...
                    </p>
                )}

                {/* Trạng thái lỗi */}
                {error && (
                    <p className="conversation-sidebar__status conversation-sidebar__status--error">
                        {error}
                    </p>
                )}

                {/* Không tìm thấy */}
                {!loading &&
                    !error &&
                    filteredConversations.length === 0 && (
                        <p className="conversation-sidebar__status">
                            {normalizedKeyword
                                ? 'Không tìm thấy cuộc trò chuyện'
                                : 'Chưa có cuộc trò chuyện nào'}
                        </p>
                    )}

                {/* Danh sách */}
                {!error &&
                    filteredConversations.map((conversation) => (
                        <ConversationItem
                            key={`${currentUserName}-${conversation.type}-${conversation.name.toLowerCase()}`}
                            conversation={conversation}
                            isSelected={conversation.id === selectedId}
                            onSelect={onSelectConversation}
                        />
                    ))}
            </div>

            {/* Popup kết bạn & tạo nhóm chat */}
            {isNewModalOpen && (
                <NewConversationModal
                    currentUserName={currentUserName}
                    conversations={accountConversations}
                    onClose={() => setIsNewModalOpen(false)}
                    onSelectConversation={onSelectConversation}
                    onAddFriend={onAddFriend}
                    onCreateGroup={onCreateGroup}
                    onJoinGroup={onJoinGroup}
                />
            )}
        </aside>
    )
}

export default ConversationList
