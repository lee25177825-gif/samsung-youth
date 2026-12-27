import React, { useEffect, useState } from 'react';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  increment,
} from 'firebase/firestore';
import { Megaphone, Pin, Trash2, CheckCircle2, Plus, X } from 'lucide-react';

export function NoticeSection({ db, currentUserName = '' }) {
  const [notices, setNotices] = useState([]);
  const [isOpenModal, setIsOpenModal] = useState(false);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState(currentUserName);
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, 'notices'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
      setNotices(list);
    });
    return () => unsub();
  }, [db]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!db) return;
    if (!title.trim() || !content.trim()) {
      setErrorMsg('제목과 내용을 모두 입력해 주세요.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await addDoc(collection(db, 'notices'), {
        title: title.trim(),
        author: (author || currentUserName || '운영진').trim(),
        content: content.trim(),
        isPinned,
        checks: 0,
        createdAt: Date.now(),
      });
      setTitle('');
      setContent('');
      setIsPinned(false);
      setIsOpenModal(false);
    } catch {
      setErrorMsg('등록에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (notice) => {
    if (!db) return;
    await updateDoc(doc(db, 'notices', notice.id), { isPinned: !notice.isPinned });
  };

  const handleCheck = async (noticeId) => {
    if (!db) return;
    await updateDoc(doc(db, 'notices', noticeId), { checks: increment(1) });
  };

  const handleDelete = async (noticeId) => {
    if (!db) return;
    await deleteDoc(doc(db, 'notices', noticeId));
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-stone-900">청년부 공지사항</h2>
            <p className="text-xs text-stone-500">예배 안내, 모임 일정, 중요 소식을 한곳에 모아둡니다.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsOpenModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          공지 작성
        </button>
      </div>

      {notices.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-stone-500 text-sm">
          등록된 공지사항이 없습니다. 첫 공지를 올려보세요!
        </div>
      ) : (
        <div className="space-y-3">
          {notices.map((notice) => (
            <article
              key={notice.id}
              className={`rounded-2xl border p-5 space-y-3 ${
                notice.isPinned
                  ? 'bg-amber-50/60 border-amber-300'
                  : 'bg-white border-stone-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {notice.isPinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-200 text-amber-900">
                        <Pin className="w-3 h-3" />
                        중요 공지
                      </span>
                    )}
                    <h3 className="font-bold text-stone-900 text-base">{notice.title}</h3>
                  </div>
                  <p className="text-xs text-stone-400">
                    작성자: {notice.author} ·{' '}
                    {notice.createdAt ? new Date(notice.createdAt).toLocaleDateString('ko-KR') : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleTogglePin(notice)}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                >
                  {notice.isPinned ? '고정 해제' : '상단 고정'}
                </button>
              </div>

              <p className="text-sm text-stone-700 whitespace-pre-line leading-relaxed">
                {notice.content}
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => handleCheck(notice.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  확인했어요 ({notice.checks || 0})
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(notice.id)}
                  className="inline-flex items-center gap-1 text-xs text-stone-400 hover:text-rose-600 px-2 py-1.5 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  삭제
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {isOpenModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900">새 공지 작성</h3>
              <button type="button" onClick={() => setIsOpenModal(false)} className="p-1 text-stone-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              placeholder="공지 제목 (예: 이번 주일 청년부 모임 안내)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
            <input
              type="text"
              placeholder="작성자 이름"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
            <textarea
              rows={5}
              placeholder="공지 내용을 입력하세요"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />

            <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
              />
              중요 공지로 상단 고정
            </label>

            {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsOpenModal(false)}
                className="px-4 py-2 rounded-xl text-sm text-stone-600 hover:bg-stone-100"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? '등록 중...' : '등록하기'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
