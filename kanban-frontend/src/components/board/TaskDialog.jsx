import { EMPTY_TASK_FORM } from '../../constants';
import Modal, { ModalHeader } from '../common/Modal';
import Comments from './Comments';
import TaskDetails from './TaskDetails';
import TaskForm from './TaskForm';

/**
 * The dialog of a card:
 *   { mode: 'view', taskId }              everything about the card, and its comments
 *   { mode: 'edit', taskId, back }        the form; back = 'view' returns to the card afterwards, otherwise it closes
 *   { mode: 'create', columnId }          the form of a new card
 * The card is read from the board on every render, so live changes of other users show up here too;
 * a card deleted meanwhile simply closes the dialog.
 * tasks is what useTaskActions returns (plus confirmDelete); onChange switches the mode.
 */
export default function TaskDialog({ dialog, board, user, tasks, onChange, onClose }) {
    if (dialog.mode === 'create') {
        const canTakeIt = board.assignees.some((m) => m.userId === user.id);
        const initial = { ...EMPTY_TASK_FORM, assigneeId: canTakeIt ? user.id : null };
        return (
            <Modal label="New card" onClose={onClose} closeOnBackdrop={false}>
                <ModalHeader onClose={onClose}><h2 className="modal-title">New card</h2></ModalHeader>
                <TaskForm
                    initial={initial}
                    board={board}
                    currentUserId={user.id}
                    columns={board.columns}
                    columnId={dialog.columnId}
                    submitLabel="Create"
                    onCancel={onClose}
                    onDeleteTag={tasks.deleteTag}
                    onSubmit={(form, columnId) => {
                        tasks.createTask(columnId, form);
                        onClose();
                    }}
                />
            </Modal>
        );
    }

    const task = board.findTask(dialog.taskId);
    if (!task) return null;

    if (dialog.mode === 'edit' && board.canEdit) {
        const leave = () => (dialog.back === 'view' ? onChange({ mode: 'view', taskId: task.id }) : onClose());
        return (
            <Modal label={`Edit ${task.code}`} onClose={leave} closeOnBackdrop={false}>
                <ModalHeader onClose={onClose}><h2 className="modal-title">Edit {task.code}</h2></ModalHeader>
                <TaskForm
                    key={task.id}
                    initial={task.toForm()}
                    initialAssigneeName={task.assigneeName}
                    board={board}
                    currentUserId={user.id}
                    submitLabel="Save"
                    onCancel={leave}
                    onDeleteTag={tasks.deleteTag}
                    onSubmit={(form) => {
                        tasks.updateTask(task.id, form);
                        leave();
                    }}
                />
            </Modal>
        );
    }

    return (
        <Modal label={`${task.code}: ${task.name}`} onClose={onClose} wide>
            <ModalHeader onClose={onClose}><span className="task-code">{task.code}</span></ModalHeader>
            <TaskDetails
                task={task}
                column={board.columns.find((col) => col.id === task.columnId)}
                canEdit={board.canEdit}
                onEdit={() => onChange({ mode: 'edit', taskId: task.id, back: 'view' })}
                onDelete={() => tasks.confirmDelete(task)}
            />
            <Comments
                taskId={task.id}
                count={task.commentsCount}
                setCommentsCount={tasks.setCommentsCount}
                canComment={board.canEdit}
                canModerate={board.canManage}
                currentUserId={user.id}
            />
        </Modal>
    );
}
