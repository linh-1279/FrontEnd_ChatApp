import type { Conversation } from '../conversationSlice'
import '../conversations.css'

type Props = {
    conversation: Conversation | null
}

function ConversationInfo({ conversation }: Props) {
    if (!conversation) {
        return (
            <div className="conversation-info">
                <div className="conversation-info-empty">
                    <p>Chọn cuộc trò chuyện</p>
                </div>
            </div>
        )
    }

    return (
        <div className="conversation-info">
            <div className="conversation-avatar">
                {conversation.name.charAt(0).toUpperCase()}
            </div>
            <div className="conversation-info-text">
                <h3>{conversation.name}</h3>
                <p>
                    {conversation.type === 1
                        ? 'Cuộc trò chuyện nhóm'
                        : 'Cuộc trò chuyện cá nhân'}
                </p>
            </div>
        </div>
    )
}

export default ConversationInfo