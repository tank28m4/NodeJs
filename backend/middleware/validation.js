const validateArticle = (title, content) => {
    if (!title || !content) {
        return 'Title and content are required';
    }
    if (typeof title !== 'string' || typeof content !== 'string') {
        return 'Title and content must be strings';
    }
    if (title.trim() === '' || content.trim() === '') {
        return 'Title and content cannot be empty';
    }
    return null;
};

export default validateArticle;
