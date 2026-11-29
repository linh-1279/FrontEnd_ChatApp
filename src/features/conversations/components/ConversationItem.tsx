import type { Conversation } from '../conversationSlice'
import '../conversations.css'

type ConversationItemProps = {
    conversation: Conversation
    isSelected: boolean
    onSelect: (id: number) => void
}

function ConversationItem({
    conversation,
    isSelected,
    onSelect
}: ConversationItemProps) {
    // Lấy chữ cái đầu để hiển thị avatar
    const avatarLetter = conversation.name.charAt(0).toUpperCase()

    // Xác định class cho trạng thái đã chọn
    const itemClass = [
        'conversation-item',
        isSelected ? 'conversation-item--active' : ''
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div
            className={itemClass}
            onClick={() => onSelect(conversation.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(conversation.id)
                }
            }}
        >
            {/* Avatar */}
            <div className="conversation-item__avatar-wrapper">
                <div
                    className={`conversation-item__avatar ${
                        conversation.type === 1
                            ? 'conversation-item__avatar--group'
                            : ''
                    }`}
                >
                    {conversation.type === 1 ? '👥' : avatarLetter}
                </div>

                {/* Trạng thái trực tuyến */}
                {conversation.type === 0 && conversation.online && (
                    <span className="conversation-item__online-dot" />
                )}
            </div>

            {/* Nội dung chính */}
            <div className="conversation-item__content">
                <div className="conversation-item__top-row">
                    <h3 className="conversation-item__name">
                        {conversation.name}
                    </h3>

                    <span className="conversation-item__time">
                        {conversation.lastMessageTime}
                    </span>
                </div>

                <div className="conversation-item__bottom-row">
                    <p className="conversation-item__last-message">
                        {conversation.lastMessage}
                    </p>

                    {conversation.unreadCount > 0 && (
                        <span className="conversation-item__badge">
                            {conversation.unreadCount > 99
                                ? '99+'
                                : conversation.unreadCount}
                        </span>
                    )}
                </div>
            </div>
        </div>
    )
}

export default ConversationItem
