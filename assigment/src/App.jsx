import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { FaGithub, FaMoon, FaSun, FaSearch, FaTimes, FaStar, FaCodeBranch, 
         FaCalendarAlt, FaDatabase, FaUser, FaUsers, FaBook, FaFilter, 
         FaExternalLinkAlt, FaCheck, FaExclamationTriangle, FaSpinner,
         FaBookmark, FaRegBookmark, FaInfoCircle, FaEye, FaArrowUp, 
         FaRegStar, FaTrash, FaEraser, FaBookOpen } from 'react-icons/fa';
import './App.css';

// Custom hook for debouncing
function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}

// Custom hook for localStorage (Bookmark feature)
function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  const setValue = (value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) {
      console.error(error);
    }
  };
  return [storedValue, setValue];
}

// Reusable Loading Component
const LoadingSpinner = ({ message = "Loading..." }) => (
  <div className="state-message loading">
    <FaSpinner className="spinner-icon" />
    <p>{message}</p>
  </div>
);

// Reusable Error Component
const ErrorMessage = ({ message, onRetry }) => (
  <div className="state-message error">
    <FaExclamationTriangle />
    <p>{message}</p>
    {onRetry && <button onClick={onRetry} className="retry-btn">Try Again</button>}
  </div>
);

// Reusable Empty State Component
const EmptyState = ({ message, icon, action }) => (
  <div className="state-message empty">
    <span className="empty-icon">{icon || '🔍'}</span>
    <p>{message}</p>
    {action}
  </div>
);

// Reusable User Card Component
const UserCard = ({ user, isSelected, onClick }) => (
  <div className={`user-card ${isSelected ? 'active' : ''}`} onClick={() => onClick(user)}>
    <img src={user.avatar_url} alt={user.login} className="avatar" />
    <div className="user-info">
      <div className="username"><FaUser /> {user.login}</div>
      {user.type && <div className="user-type"><FaUsers /> {user.type}</div>}
    </div>
    {isSelected && <FaCheck className="selected-indicator" />}
  </div>
);

// Reusable Repository Card Component with Bookmark & Extra Details
const RepositoryCard = ({ repo, isBookmarked, onBookmark, onViewDetails }) => (
  <div className="repo-card">
    <div className="repo-header">
      <a href={repo.html_url} target="_blank" rel="noopener noreferrer" className="repo-name">
        📁 {repo.name}
      </a>
      <div className="repo-actions">
        <button onClick={() => onBookmark(repo)} className={`bookmark-btn ${isBookmarked ? 'active' : ''}`}>
          {isBookmarked ? <FaBookmark /> : <FaRegBookmark />}
        </button>
        <button onClick={() => onViewDetails(repo)} className="details-btn" title="View Details">
          <FaInfoCircle />
        </button>
      </div>
    </div>
    
    {repo.description && <p className="repo-description">{repo.description.substring(0, 150)}...</p>}
    
    <div className="repo-stats">
      <span><FaStar /> {repo.stargazers_count.toLocaleString()}</span>
      <span><FaCodeBranch /> {repo.forks_count.toLocaleString()}</span>
      {repo.language && <span><FaDatabase /> {repo.language}</span>}
      <span><FaCalendarAlt /> {new Date(repo.updated_at).toLocaleDateString()}</span>
    </div>
  </div>
);

// Reusable Repository Details Modal (Extra Details Feature)
const RepoDetailsModal = ({ repo, onClose }) => {
  if (!repo) return null;
  
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{repo.name}</h2>
          <button onClick={onClose} className="modal-close"><FaTimes /></button>
        </div>
        
        <div className="modal-body">
          <p className="modal-description">{repo.description || "No description provided"}</p>
          
          <div className="modal-details">
            <div className="detail-item">
              <FaStar /> <strong>Stars:</strong> {repo.stargazers_count.toLocaleString()}
            </div>
            <div className="detail-item">
              <FaCodeBranch /> <strong>Forks:</strong> {repo.forks_count.toLocaleString()}
            </div>
            <div className="detail-item">
              <FaEye /> <strong>Watchers:</strong> {repo.watchers_count.toLocaleString()}
            </div>
            <div className="detail-item">
              <FaDatabase /> <strong>Language:</strong> {repo.language || "Not specified"}
            </div>
            <div className="detail-item">
              <FaCalendarAlt /> <strong>Created:</strong> {new Date(repo.created_at).toLocaleDateString()}
            </div>
            <div className="detail-item">
              <FaArrowUp /> <strong>Last Updated:</strong> {new Date(repo.updated_at).toLocaleDateString()}
            </div>
            <div className="detail-item">
              <FaRegStar /> <strong>Default Branch:</strong> {repo.default_branch}
            </div>
            <div className="detail-item">
              📦 <strong>Size:</strong> {(repo.size / 1024).toFixed(2)} MB
            </div>
            <div className="detail-item">
              🐛 <strong>Open Issues:</strong> {repo.open_issues_count}
            </div>
            <div className="detail-item">
              <FaExternalLinkAlt /> <strong>License:</strong> {repo.license?.name || "Not specified"}
            </div>
          </div>
          
          <a href={repo.html_url} target="_blank" rel="noopener noreferrer" className="modal-link">
            View on GitHub <FaExternalLinkAlt />
          </a>
        </div>
      </div>
    </div>
  );
};

function App() {
  // State variables
  const [searchTerm, setSearchTerm] = useState('');
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [darkMode, setDarkMode] = useState(false);
  const [sortType, setSortType] = useState('stars');
  const [languageFilter, setLanguageFilter] = useState('all');
  
  // Bonus 1: Pagination / Infinite Scroll
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const observerRef = useRef();
  
  // Bonus 2: Bookmark repositories (localStorage)
  const [bookmarks, setBookmarks] = useLocalStorage('github_bookmarks', []);
  
  // Bonus 3: Extra details
  const [selectedRepo, setSelectedRepo] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const debouncedSearchTerm = useDebounce(searchTerm, 500);

  // Clear Everything Function
  const clearEverything = () => {
    setSearchTerm('');
    setUsers([]);
    setSelectedUser(null);
    setRepos([]);
    setError(null);
    setSortType('stars');
    setLanguageFilter('all');
    setPage(1);
    setHasMore(true);
    setLoadingMore(false);
    setSelectedRepo(null);
    setShowModal(false);
  };

  // Clear Bookmarks Function
  const clearAllBookmarks = () => {
    if (window.confirm('Are you sure you want to clear ALL bookmarks? This action cannot be undone.')) {
      setBookmarks([]);
    }
  };

  // Clear Current Repositories Function
  const clearCurrentRepos = () => {
    if (window.confirm('Clear the currently displayed repositories?')) {
      setRepos([]);
      setSelectedUser(null);
      setSortType('stars');
      setLanguageFilter('all');
    }
  };

  // Search users with pagination
  const searchUsers = useCallback(async (query, pageNum = 1, isLoadMore = false) => {
    if (!query.trim()) {
      setUsers([]);
      return;
    }

    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);
    
    try {
      const response = await fetch(
        `https://api.github.com/search/users?q=${encodeURIComponent(query)}&per_page=20&page=${pageNum}`
      );
      
      if (!response.ok) throw new Error('GitHub API error');
      
      const data = await response.json();
      
      if (isLoadMore) {
        setUsers(prev => [...prev, ...(data.items || [])]);
        setHasMore(data.items && data.items.length === 20);
      } else {
        setUsers(data.items || []);
        setHasMore(data.items && data.items.length === 20);
      }
    } catch (err) {
      setError('Failed to fetch users. Please try again!');
      console.error(err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  // Fetch repositories for selected user
  const fetchUserRepos = async (username) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(
        `https://api.github.com/users/${username}/repos?per_page=100&sort=updated`
      );
      
      if (!response.ok) throw new Error('Failed to fetch repositories');
      
      const data = await response.json();
      setRepos(data);
    } catch (err) {
      setError('Failed to load repositories');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Handle user click
  const handleUserClick = async (user) => {
    setSelectedUser(user);
    await fetchUserRepos(user.login);
  };

  // Handle search with debounce
  useEffect(() => {
    setPage(1);
    searchUsers(debouncedSearchTerm, 1, false);
  }, [debouncedSearchTerm, searchUsers]);

  // Infinite scroll implementation
  useEffect(() => {
    if (!hasMore || loading || loadingMore || !searchTerm) return;
    
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore) {
          const nextPage = page + 1;
          setPage(nextPage);
          searchUsers(debouncedSearchTerm, nextPage, true);
        }
      },
      { threshold: 0.1 }
    );

    if (observerRef.current) {
      observer.observe(observerRef.current);
    }

    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, page, searchTerm, debouncedSearchTerm, searchUsers]);

  // Bookmark functions
  const toggleBookmark = (repo) => {
    const isBookmarked = bookmarks.some(b => b.id === repo.id);
    if (isBookmarked) {
      setBookmarks(bookmarks.filter(b => b.id !== repo.id));
    } else {
      setBookmarks([...bookmarks, {
        id: repo.id,
        name: repo.name,
        owner: repo.owner.login,
        url: repo.html_url,
        stars: repo.stargazers_count,
        description: repo.description,
        language: repo.language,
        addedAt: new Date().toISOString()
      }]);
    }
  };

  // Show extra details
  const showRepoDetails = (repo) => {
    setSelectedRepo(repo);
    setShowModal(true);
  };

  // Get unique languages
  const uniqueLanguages = useMemo(() => {
    return ['all', ...new Set(repos.map(repo => repo.language).filter(Boolean))];
  }, [repos]);

  // Filter and sort repositories
  const filteredAndSortedRepos = useMemo(() => {
    let filtered = [...repos];
    
    if (languageFilter !== 'all') {
      filtered = filtered.filter(repo => repo.language === languageFilter);
    }
    
    if (sortType === 'stars') {
      filtered.sort((a, b) => b.stargazers_count - a.stargazers_count);
    } else if (sortType === 'forks') {
      filtered.sort((a, b) => b.forks_count - a.forks_count);
    } else if (sortType === 'name') {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortType === 'updated') {
      filtered.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
    }
    
    return filtered;
  }, [repos, sortType, languageFilter]);

  // Get bookmarked repos for current user
  const userBookmarks = bookmarks.filter(b => b.owner === selectedUser?.login);

  return (
    <div className={`app ${darkMode ? 'dark-mode' : 'light-mode'}`}>
      {/* Header with Dark Mode Toggle and Clear Buttons */}
      <header className="header">
        <div className="header-content">
          <h1 style={{ color: "white" }} ><FaGithub /> GitHub Explorer</h1>
          <p className="header-subtitle">Discover developers and their code</p>
        </div>
        <div className="header-actions">
          {bookmarks.length > 0 && (
            <div className="bookmarks-info">
              <FaBookmark /> {bookmarks.length} Bookmarked
            </div>
          )}
          
          {/* Clear Bookmarks Button */}
          {bookmarks.length > 0 && (
            <button onClick={clearAllBookmarks} className="clear-bookmarks-btn" title="Clear all bookmarks">
              <FaTrash /> Clear Bookmarks
            </button>
          )}
          
          {/* Clear Current Repos Button */}
          {selectedUser && repos.length > 0 && (
            <button onClick={clearCurrentRepos} className="clear-repos-btn" title="Clear current repositories">
              <FaBookOpen /> Clear Repos
            </button>
          )}
          
          {/* Clear Everything Button */}
          {(searchTerm || users.length > 0 || selectedUser) && (
            <button onClick={clearEverything} className="clear-all-btn" title="Clear everything">
              <FaEraser /> Clear All
            </button>
          )}
          
          <button onClick={() => setDarkMode(!darkMode)} className="dark-toggle">
            {darkMode ? <><FaSun /> Light</> : <><FaMoon /> Dark</>}
          </button>
        </div>
      </header>

      <div className="container">
        {/* LEFT SIDEBAR - Search & Users */}
        <div className="sidebar">
          <div className="search-section">
            <FaSearch className="search-icon" />
            <input
              type="text"
              placeholder="Search GitHub users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="clear-search">
                <FaTimes />
              </button>
            )}
          </div>

          {/* Search Stats */}
          {users.length > 0 && (
            <div className="search-stats">
              Found {users.length} users {hasMore && ' (scroll for more)'}
            </div>
          )}

          {/* Loading State */}
          {loading && users.length === 0 && <LoadingSpinner message="Searching GitHub users..." />}

          {/* Error State */}
          {error && <ErrorMessage message={error} onRetry={() => searchUsers(searchTerm)} />}

          {/* Empty State */}
          {!loading && !error && users.length === 0 && searchTerm && (
            <EmptyState message={`No users found for "${searchTerm}"`} icon="🔍" />
          )}

          {/* Users List */}
          <div className="users-list">
            {users.map(user => (
              <UserCard
                key={user.id}
                user={user}
                isSelected={selectedUser?.id === user.id}
                onClick={handleUserClick}
              />
            ))}
          </div>

          {/* Infinite Scroll Trigger */}
          {!loading && users.length > 0 && hasMore && (
            <div ref={observerRef} className="infinite-scroll-trigger">
              {loadingMore ? <FaSpinner className="spinner-icon-small" /> : 'Scroll for more users...'}
            </div>
          )}

          {/* Welcome State */}
          {!searchTerm && !loading && users.length === 0 && (
            <div className="state-message welcome">
              <FaGithub />
              <p>Start typing to search for GitHub users</p>
            </div>
          )}
        </div>

        {/* RIGHT CONTENT - Repositories */}
        <div className="content">
          {selectedUser ? (
            <>
              <div className="content-header">
                <div className="user-profile">
                  <img src={selectedUser.avatar_url} alt={selectedUser.login} className="profile-avatar" />
                  <div>
                    <h2><FaUser /> {selectedUser.login}</h2>
                    {selectedUser.name && <p className="user-name">{selectedUser.name}</p>}
                    <a href={selectedUser.html_url} target="_blank" rel="noopener noreferrer" className="github-link">
                      View on GitHub <FaExternalLinkAlt />
                    </a>
                  </div>
                </div>
                
                <div className="repo-summary">
                  <FaBook /> {filteredAndSortedRepos.length} Repositories
                  {userBookmarks.length > 0 && (
                    <span className="bookmark-badge">
                      <FaBookmark /> {userBookmarks.length} Bookmarked
                    </span>
                  )}
                </div>
              </div>

              {/* Sort and Filter Options */}
              <div className="filters-bar">
                <div className="filter-group">
                  <label><FaFilter /> Sort by:</label>
                  <select value={sortType} onChange={(e) => setSortType(e.target.value)}>
                    <option value="stars">⭐ Most Stars</option>
                    <option value="forks">🍴 Most Forks</option>
                    <option value="updated">🕒 Recently Updated</option>
                    <option value="name">📝 Name A-Z</option>
                  </select>
                </div>

                <div className="filter-group">
                  <label><FaDatabase /> Language:</label>
                  <select value={languageFilter} onChange={(e) => setLanguageFilter(e.target.value)}>
                    {uniqueLanguages.map(lang => (
                      <option key={lang} value={lang}>
                        {lang === 'all' ? '🌐 All Languages' : `📘 ${lang}`}
                      </option>
                    ))}
                  </select>
                </div>

                {repos.length > 0 && (
                  <div className="filter-info">
                    Showing {filteredAndSortedRepos.length} of {repos.length} repos
                  </div>
                )}
              </div>

              {/* Loading Repos */}
              {loading && <LoadingSpinner message="Loading repositories..." />}

              {/* Repositories List */}
              {!loading && (
                <div className="repos-list">
                  {filteredAndSortedRepos.map(repo => (
                    <RepositoryCard
                      key={repo.id}
                      repo={repo}
                      isBookmarked={bookmarks.some(b => b.id === repo.id)}
                      onBookmark={toggleBookmark}
                      onViewDetails={showRepoDetails}
                    />
                  ))}
                </div>
              )}

              {/* Empty Repos State */}
              {!loading && filteredAndSortedRepos.length === 0 && repos.length > 0 && (
                <EmptyState 
                  message="No repositories match your filters" 
                  icon="🔍"
                  action={
                    <button onClick={() => {
                      setLanguageFilter('all');
                      setSortType('stars');
                    }} className="clear-filters-btn">
                      Clear Filters
                    </button>
                  }
                />
              )}

              {!loading && repos.length === 0 && !error && (
                <EmptyState message="No public repositories found" icon="📭" />
              )}
            </>
          ) : (
            <div className="welcome-screen">
              <FaGithub className="welcome-icon" />
              <h3>Select a GitHub User</h3>
              <p>Click on any user from the left panel to see their repositories</p>
              {bookmarks.length > 0 && (
                <div className="bookmarks-section">
                  <div className="bookmarks-header">
                    <h4><FaBookmark /> Your Bookmarks ({bookmarks.length})</h4>
                    <button onClick={clearAllBookmarks} className="clear-bookmarks-small">
                      <FaTrash /> Clear All
                    </button>
                  </div>
                  <div className="bookmarks-list">
                    {bookmarks.map(bookmark => (
                      <div key={bookmark.id} className="bookmark-item">
                        <a href={bookmark.url} target="_blank" rel="noopener noreferrer">
                          {bookmark.owner}/{bookmark.name}
                        </a>
                        <span>⭐ {bookmark.stars}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Extra Details Modal */}
      {showModal && (
        <RepoDetailsModal repo={selectedRepo} onClose={() => setShowModal(false)} />
      )}

      <footer className="footer">
        <p>Made with ❤️ using GitHub API | {bookmarks.length} Bookmarks Saved</p>
      </footer>
    </div>
  );
}

export default App;