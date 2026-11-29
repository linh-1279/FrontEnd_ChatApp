import { useState } from 'react'

import type { Conversation } from '../../features/conversations/conversationSlice'
import ConversationItem from '../../features/conversations/components/ConversationItem'
import '../../features/conversations/conversations.css'

type ConversationListProps = {
    conversations: Conversation[]
    selectedId: number | null
    onSelectConversation: (id: number) => void
    loading: boolean
    error: string | null
}

function ConversationList({
    conversations,
    selectedId,
    onSelectConversation,
    loading,
    error
}: ConversationListProps) {
    const [searchText, setSearchText] = useState('')

    // Lọc danh sách theo từ khóa tìm kiếm
    const filteredConversations = conversations.filter((conversation) =>
        conversation.name.toLowerCase().includes(searchText.toLowerCase())
    )

    return (
        <aside className="conversation-sidebar">
            {/* Header: thông tin user và nút tạo cuộc trò chuyện */}
            <header className="conversation-sidebar__header">
                <div className="conversation-sidebar__user">
                    <div className="conversation-sidebar__user-avatar">L</div>
                    <h2 className="conversation-sidebar__title">Tin nhắn</h2>
                </div>

                <button
                    type="button"
                    className="conversation-sidebar__new-btn"
                    aria-label="Tạo cuộc trò chuyện mới"
                    title="Cuộc trò chuyện mới"
                >
                    ✏️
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
                <button type="button" className="conversation-sidebar__tab conversation-sidebar__tab--active">
                    Tất cả
                </button>
                <button type="button" className="conversation-sidebar__tab">
                    Cá nhân
                </button>
                <button type="button" className="conversation-sidebar__tab">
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
                {!loading &&
                    !error &&
                    filteredConversations.length === 0 && (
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
                            key={conversation.id}
                            conversation={conversation}
                            isSelected={conversation.id === selectedId}
                            onSelect={onSelectConversation}
                        />
                    ))}
            </div>
        </aside>
    )
}

export default ConversationList
