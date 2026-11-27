import React, { useState, useEffect, useRef } from 'react';
import './App.css';

import { Amplify } from 'aws-amplify';
import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';

import { generateClient } from 'aws-amplify/data';
import { uploadData, getUrl, remove } from 'aws-amplify/storage';
import outputs from './amplify_outputs.json';

Amplify.configure(outputs);
const client = generateClient();

function NotesBoard({ signOut, user }) {
  const [notes, setNotes] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  // 拉取笔记列表，并为关联的 S3 图片生成临时签名浏览 URL
  const fetchNotes = async () => {
    try {
      setLoading(true);
      const { data: items, errors } = await client.models.Note.list();
      if (errors) {
        console.error('查询笔记失败:', errors);
        return;
      }

      // 并发解析每条笔记的 S3 图片访问链接
      const notesWithUrls = await Promise.all(
        (items || []).map(async (note) => {
          if (note.image) {
            try {
              const link = await getUrl({ path: note.image });
              return { ...note, imageUrl: link.url.toString() };
            } catch (err) {
              console.warn(`获取图片链接失败 (${note.image}):`, err);
            }
          }
          return note;
        })
      );

      setNotes(notesWithUrls);
    } catch (error) {
      console.error('加载列表异常:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, []);

  // 创建笔记（先上传图片到 S3，再将路径写入 DynamoDB）
  const handleCreateNote = async (e) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) {
      alert('请填写笔记标题和内容描述');
      return;
    }

    try {
      setSubmitting(true);
      let imagePath = null;

      // 如果选择了图片，先上传至 S3 用户专属目录
      if (file) {
        const uniqueName = `${Date.now()}_${file.name}`;
        const result = await uploadData({
          path: ({ identityId }) => `media/${identityId}/${uniqueName}`,
          data: file,
          options: {
            contentType: file.type,
          },
        }).result;
        imagePath = result.path;
      }

      // 将元数据写入 DynamoDB
      const { data: newNote, errors } = await client.models.Note.create({
        name: name.trim(),
        description: description.trim(),
        image: imagePath,
      });

      if (errors || !newNote) {
        console.error('创建笔记失败:', errors);
        alert('创建笔记失败，请检查控制台日志');
        return;
      }

      // 清空表单并刷新列表展示
      setName('');
      setDescription('');
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await fetchNotes();
    } catch (error) {
      console.error('提交流程异常:', error);
      alert('上传或保存失败，请查看控制台日志');
    } finally {
      setSubmitting(false);
    }
  };

  // 删除笔记（同时级联清理 S3 图片对象）
  const handleDeleteNote = async (note) => {
    try {
      // 若包含图片附件，优先从 S3 桶中删除孤儿文件
      if (note.image) {
        await remove({ path: note.image });
      }
      const { errors } = await client.models.Note.delete({ id: note.id });
      if (errors) {
        console.error('删除数据库记录失败:', errors);
        return;
      }
      setNotes((prev) => prev.filter((item) => item.id !== note.id));
    } catch (error) {
      console.error('删除异常:', error);
      alert('删除失败，请查看控制台日志');
    }
  };

  return (
    <main style={styles.container}>
      <header style={styles.header}>
        <h1>我的全栈图文云笔记</h1>
        <div style={styles.userInfo}>
          <span>{user?.signInDetails?.loginId || user?.username}</span>
          <button onClick={signOut} style={styles.signOutButton}>
            退出登录
          </button>
        </div>
      </header>

      <form onSubmit={handleCreateNote} style={styles.form}>
        <input
          type="text"
          placeholder="笔记标题"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={styles.input}
          disabled={submitting}
        />
        <input
          type="text"
          placeholder="笔记内容描述..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={styles.input}
          disabled={submitting}
        />
        <input
          type="file"
          accept="image/*"
          ref={fileInputRef}
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          style={styles.fileInput}
          disabled={submitting}
        />
        <button type="submit" style={styles.submitButton} disabled={submitting}>
          {submitting ? '正在保存上传...' : '+ 创建笔记'}
        </button>
      </form>

      <section style={styles.listSection}>
        {loading ? (
          <p>正在加载云端笔记...</p>
        ) : notes.length === 0 ? (
          <p style={styles.emptyTip}>暂无笔记，快来上传第一条图文记录吧！</p>
        ) : (
          <div style={styles.grid}>
            {notes.map((note) => (
              <article key={note.id} style={styles.card}>
                <div style={styles.cardBody}>
                  <h3 style={styles.cardTitle}>{note.name}</h3>
                  <p style={styles.cardDesc}>{note.description}</p>
                  {note.imageUrl && (
                    <img
                      src={note.imageUrl}
                      alt={note.name}
                      style={styles.cardImage}
                    />
                  )}
                </div>
                <button
                  onClick={() => handleDeleteNote(note)}
                  style={styles.deleteButton}
                >
                  删除笔记
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function App() {
  return (
    <Authenticator>
      {({ signOut, user }) => <NotesBoard signOut={signOut} user={user} />}
    </Authenticator>
  );
}

const styles = {
  container: {
    maxWidth: '760px',
    margin: '40px auto',
    padding: '28px',
    borderRadius: '12px',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    backgroundColor: '#fff',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid #eaeaea',
    paddingBottom: '16px',
    marginBottom: '24px',
  },
  userInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    fontSize: '14px',
    color: '#666',
  },
  signOutButton: {
    padding: '6px 14px',
    backgroundColor: '#f3f4f6',
    border: '1px solid #d1d5db',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    marginBottom: '32px',
    padding: '18px',
    backgroundColor: '#f9fafb',
    borderRadius: '8px',
  },
  input: {
    padding: '10px 14px',
    fontSize: '15px',
    borderRadius: '6px',
    border: '1px solid #d1d5db',
    outline: 'none',
  },
  fileInput: {
    fontSize: '14px',
  },
  submitButton: {
    padding: '12px 20px',
    backgroundColor: '#047d95',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    fontWeight: 'bold',
    cursor: 'pointer',
  },
  listSection: {
    marginTop: '16px',
  },
  emptyTip: {
    textAlign: 'center',
    color: '#9ca3af',
    padding: '24px 0',
  },
  grid: {
    display: 'grid',
    gap: '16px',
  },
  card: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: '16px',
    border: '1px solid #e5e7eb',
    borderRadius: '8px',
  },
  cardBody: {
    flex: 1,
    paddingRight: '16px',
  },
  cardTitle: {
    margin: '0 0 6px 0',
    fontSize: '18px',
  },
  cardDesc: {
    margin: '0 0 12px 0',
    color: '#4b5563',
    fontSize: '14px',
  },
  cardImage: {
    maxWidth: '100%',
    maxHeight: '280px',
    borderRadius: '6px',
    objectFit: 'contain',
  },
  deleteButton: {
    backgroundColor: '#fee2e2',
    color: '#ef4444',
    border: 'none',
    padding: '6px 12px',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '13px',
    whiteSpace: 'nowrap',
  },
};

export default App;