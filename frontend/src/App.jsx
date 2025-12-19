import { useState, useEffect } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import './App.css';

const API_URL = 'http://localhost:3000';

function App() {
  const [workspaces, setWorkspaces] = useState([]);
  const [currentWorkspace, setCurrentWorkspace] = useState(1);
  const [articles, setArticles] = useState([]);
  const [currentView, setCurrentView] = useState('list');
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentContent, setEditingCommentContent] = useState('');

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:3000');

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'update') {
        const id = Date.now();
        setNotifications(prev => [...prev, { id, message: data.message }]);
        setTimeout(() => {
          setNotifications(prev => prev.filter(n => n.id !== id));
        }, 3000);
      }
    };

    return () => ws.close();
  }, []);

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  useEffect(() => {
    fetchArticles();
  }, [currentWorkspace]);

  const fetchWorkspaces = async () => {
    try {
      const response = await fetch(`${API_URL}/workspaces`);
      if (!response.ok) throw new Error('Failed to fetch workspaces');
      const data = await response.json();
      setWorkspaces(data);
    } catch (err) {
      setError('Failed to load workspaces');
    }
  };

  const fetchArticles = async () => {
    try {
      const response = await fetch(`${API_URL}/articles?workspaceId=${currentWorkspace}`);
      if (!response.ok) throw new Error('Failed to fetch articles');
      const data = await response.json();
      setArticles(data);
      setError('');
    } catch (err) {
      setError('Failed to load articles');
    }
  };

  const fixLinks = (html) => {
    const div = document.createElement('div');
    div.innerHTML = html;
    const links = div.querySelectorAll('a');
    links.forEach(link => {
      const href = link.getAttribute('href');
      if (href && !href.match(/^(https?:\/\/|mailto:|tel:)/)) {
        link.setAttribute('href', 'https://' + href);
      }
      link.setAttribute('target', '_blank');
    });
    return div.innerHTML;
  };

  const handleFileUpload = async (e, articleId) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_URL}/articles/${articleId}/attachments`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to upload file');
      }

      const newAttachment = await response.json();
      setSelectedArticle(prev => ({
        ...prev,
        attachments: [...(prev.attachments || []), newAttachment]
      }));

      fetchArticles();
    } catch (err) {
      setError(err.message);
    }
  };

  const viewArticle = async (id, version) => {
    try {
      const url = version ? `${API_URL}/articles/${id}?version=${version}` : `${API_URL}/articles/${id}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Article not found');
      const data = await response.json();
      data.content = fixLinks(data.content);
      setSelectedArticle(data);
      setCurrentView('view');
      setError('');
    } catch (err) {
      setError('Failed to load article');
    }
  };

  const createArticle = async (e) => {
    e.preventDefault();
    setError('');

    const cleanContent = content.replace(/<[^>]*>/g, '').trim();

    if (!title.trim()) {
      setError('Title is required');
      return;
    }

    if (!cleanContent) {
      setError('Content is required');
      return;
    }

    try {
      const url = editingId ? `${API_URL}/articles/${editingId}` : `${API_URL}/articles`;
      const method = editingId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, workspaceId: currentWorkspace }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to save article');
      }

      setTitle('');
      setContent('');
      setEditingId(null);
      setCurrentView('list');
      fetchArticles();
    } catch (err) {
      setError(err.message);
    }
  };

  const editArticle = (article) => {
    setEditingId(article.id);
    setTitle(article.title);
    setContent(article.content);
    setCurrentView('create');
  };

  const deleteArticle = async (id) => {
    if (!confirm('Delete this article?')) return;

    try {
      const response = await fetch(`${API_URL}/articles/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete article');
      }

      setCurrentView('list');
      fetchArticles();
    } catch (err) {
      setError(err.message);
    }
  };

  const addComment = async () => {
    if (!newComment.trim()) return;

    try {
      const response = await fetch(`${API_URL}/articles/${selectedArticle.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newComment }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to add comment');
      }

      const comment = await response.json();
      setSelectedArticle(prev => ({
        ...prev,
        comments: [comment, ...(prev.comments || [])]
      }));
      setNewComment('');
    } catch (err) {
      setError(err.message);
    }
  };

  const updateComment = async (commentId) => {
    if (!editingCommentContent.trim()) return;

    try {
      const response = await fetch(`${API_URL}/comments/${commentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editingCommentContent }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to update comment');
      }

      const updated = await response.json();
      setSelectedArticle(prev => ({
        ...prev,
        comments: prev.comments.map(c => c.id === commentId ? updated : c)
      }));
      setEditingCommentId(null);
      setEditingCommentContent('');
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteComment = async (commentId) => {
    if (!confirm('Delete this comment?')) return;

    try {
      const response = await fetch(`${API_URL}/comments/${commentId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete comment');
      }

      setSelectedArticle(prev => ({
        ...prev,
        comments: prev.comments.filter(c => c.id !== commentId)
      }));
    } catch (err) {
      setError(err.message);
    }
  };

  const startEditComment = (comment) => {
    setEditingCommentId(comment.id);
    setEditingCommentContent(comment.content);
  };

  const cancelEditComment = () => {
    setEditingCommentId(null);
    setEditingCommentContent('');
  };

  return (
    <div className="app">
      <header>
        <div className="workspace-selector">
          {workspaces.map(ws => (
            <button
              key={ws.id}
              className={currentWorkspace === ws.id ? 'active' : ''}
              onClick={() => { setCurrentWorkspace(ws.id); setCurrentView('list'); }}
            >
              {ws.name}
            </button>
          ))}
        </div>
        <nav>
          <button onClick={() => setCurrentView('list')}>List</button>
          <button onClick={() => { setEditingId(null); setTitle(''); setContent(''); setCurrentView('create'); }}>Create New</button>
        </nav>
      </header>

      {notifications.map(notification => (
        <div key={notification.id} className="notification">
          {notification.message}
        </div>
      ))}

      {error && <div className="error">{error}</div>}

      <main>
        {currentView === 'list' && (
          <div className="article-list">
            {articles.length === 0 ? (
              <p>No articles found</p>
            ) : (
              <ul>
                {articles.map((article) => (
                  <li key={article.id} onClick={() => viewArticle(article.id)}>
                    {article.title}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {currentView === 'view' && selectedArticle && (
          <div className="article-view">
            {selectedArticle.versions && selectedArticle.versions.length > 0 && (
              <div className="version-bar">
                <div className="version-select">
                  <span>Version</span>
                  <select
                    value={selectedArticle.version}
                    onChange={(e) => viewArticle(selectedArticle.id, parseInt(e.target.value, 10))}
                  >
                    {selectedArticle.versions.map(v => (
                      <option key={v.id} value={v.version}>
                        {v.version}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedArticle.versions[0] && selectedArticle.version !== selectedArticle.versions[0].version && (
                  <div className="version-indicator">
                    Viewing old version (read-only)
                  </div>
                )}
              </div>
            )}
            <div className="article-actions">
              <button onClick={() => setCurrentView('list')}>Back to List</button>
              {(!selectedArticle.versions || !selectedArticle.versions[0] || selectedArticle.version === selectedArticle.versions[0].version) && (
                <button onClick={() => editArticle(selectedArticle)}>Edit</button>
              )}
              <button onClick={() => deleteArticle(selectedArticle.id)}>Delete</button>
              {(!selectedArticle.versions || !selectedArticle.versions[0] || selectedArticle.version === selectedArticle.versions[0].version) && (
                <label className="upload-btn">
                  Attach File
                  <input
                    type="file"
                    hidden
                    onChange={(e) => handleFileUpload(e, selectedArticle.id)}
                    accept="image/*,application/pdf"
                  />
                </label>
              )}
            </div>

            {selectedArticle.attachments && selectedArticle.attachments.length > 0 && (
              <div className="attachments">
                <h3>Attachments</h3>
                <div className="attachment-list">
                  {selectedArticle.attachments.map((file, index) => (
                    <a
                      key={index}
                      href={`${API_URL}${file.path}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="attachment-item"
                    >
                      {file.type.includes('image') ? '🖼️' : '📄'} {file.originalName}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <h2>{selectedArticle.title}</h2>
            <div dangerouslySetInnerHTML={{ __html: selectedArticle.content }} />

            <div className="comments-section">
              <h3>Comments</h3>
              <div className="add-comment">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Write a comment..."
                />
                <button onClick={addComment}>Add Comment</button>
              </div>
              <div className="comments-list">
                {selectedArticle.comments && selectedArticle.comments.map(comment => (
                  <div key={comment.id} className="comment-item">
                    {editingCommentId === comment.id ? (
                      <div className="comment-edit">
                        <textarea
                          value={editingCommentContent}
                          onChange={(e) => setEditingCommentContent(e.target.value)}
                        />
                        <div className="comment-edit-actions">
                          <button onClick={() => updateComment(comment.id)}>Save</button>
                          <button onClick={cancelEditComment}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p>{comment.content}</p>
                        <div className="comment-actions">
                          <button onClick={() => startEditComment(comment)}>Edit</button>
                          <button onClick={() => deleteComment(comment.id)}>Delete</button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {currentView === 'create' && (
          <div className="article-create">
            <form onSubmit={createArticle}>
              <div>
                <label>Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter article title"
                />
              </div>
              <div>
                <label>Content</label>
                <ReactQuill value={content} onChange={setContent} />
              </div>
              <button type="submit">{editingId ? 'Save' : 'Create Article'}</button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
