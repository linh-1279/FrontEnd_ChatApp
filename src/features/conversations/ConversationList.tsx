import { useState } from 'react'

import type { Conversation } from './conversationSlice'
import ConversationItem from './components/ConversationItem'
import NewConversationModal from './components/NewConversationModal'
import './conversations.css'

type FilterTab = 'all' | 'people' | 'room'

type ConversationListProps = {
    conversations: Conversation[]
    selectedId: number | null
    onSelectConversation: (id: number) => void
    loading: boolean
    error: string | null
    currentUserName?: string
    onAddFriend?: (username: string, greeting?: string) => Promise<void>
    onCreateGroup?: (
        groupName: string,
        members: string[],
        sendInvite: boolean
    ) => Promise<void>
    onJoinGroup?: (groupName: string) => Promise<void>
}

function ConversationList({
    conversations,
    selectedId,
    onSelectConversation,
    loading,
    error,
    currentUserName = '',
    onAddFriend,
    onCreateGroup,
    onJoinGroup
}: ConversationListProps) {
    const [searchText, setSearchText] = useState('')
    const [activeTab, setActiveTab] = useState<FilterTab>('all')
    const [isNewModalOpen, setIsNewModalOpen] = useState(false)

    // Chữ cái đại diện cho người dùng hiện tại trên header
    const userAvatarLetter = currentUserName
        ? currentUserName.trim().charAt(0).toUpperCase()
        : 'L'

    // Lọc danh sách theo tab (Tất cả / Cá nhân / Nhóm) và từ khóa tìm kiếm
    const filteredConversations = conversations.filter((conversation) => {
        if (activeTab === 'people' && conversation.type !== 0) return false
        if (activeTab === 'room' && conversation.type !== 1) return false

        return conversation.name
            .toLowerCase()
            .includes(searchText.toLowerCase())
    })

    return (
        <aside className="conversation-sidebar">
            {/* Header: thông tin user và nút dấu + để kết bạn / tạo nhóm chat */}
            <header className="conversation-sidebar__header">
                <div className="conversation-sidebar__user">
                    <div
                        className="conversation-sidebar__user-avatar"
                        title={currentUserName || undefined}
                    >
                        {userAvatarLetter}
                    </div>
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
                    Tất cả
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
                    Cá nhân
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
                    Nhóm
                </button>
            </div>

            {/* Danh sách cuộc trò chuyện */}
            <div className="conversation-sidebar__list">
                {/* Trạng thái tải */}
                {loading && (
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
                {!loading && !error && filteredConversations.length === 0 && (
                    <p className="conversation-sidebar__status">
                        {searchText
                            ? 'Không tìm thấy cuộc trò chuyện'
                            : 'Chưa có cuộc trò chuyện nào'}
                    </p>
                )}

                {/* Danh sách */}
                {!loading &&
                    !error &&
                    filteredConversations.map((conversation) => (
                        <ConversationItem
                            key={`${conversation.type}-${conversation.id}-${conversation.name}`}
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
                    conversations={conversations}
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
