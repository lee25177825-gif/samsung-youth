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
import { Camera, Heart, Trash2, X, Upload } from 'lucide-react';

// 원본 사진을 Firestore 문서 한도(1MB) 안에 들도록 압축
function compressImageFile(file, maxWidth = 900, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function PhotoGallerySection({ db, currentUserName = '' }) {
  const [photos, setPhotos] = useState([]);
  const [isOpenModal, setIsOpenModal] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState(currentUserName);
  const [caption, setCaption] = useState('');
  const [imageData, setImageData] = useState('');
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!db) return;
    const q = query(collection(db, 'photos'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setPhotos(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [db]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    if (!file.type.startsWith('image/')) {
      setErrorMsg('이미지 파일만 선택해 주세요.');
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      if (compressed.length > 900_000) {
        setErrorMsg('사진 용량이 너무 큽니다. 더 작은 사진으로 선택해 주세요.');
        return;
      }
      setImageData(compressed);
    } catch {
      setErrorMsg('사진을 불러오는 중 오류가 발생했습니다.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!db || !imageData) {
      setErrorMsg('사진을 먼저 선택해 주세요.');
      return;
    }
    setUploading(true);
    setErrorMsg('');
    try {
      await addDoc(collection(db, 'photos'), {
        title: title.trim() || '청년부 사진',
        author: (author || currentUserName || '익명').trim(),
        caption: caption.trim(),
        imageData,
        likes: 0,
        createdAt: Date.now(),
      });
      setTitle('');
      setCaption('');
      setImageData('');
      setIsOpenModal(false);
    } catch {
      setErrorMsg('업로드에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setUploading(false);
    }
  };

  const handleLike = async (photoId) => {
    if (!db) return;
    await updateDoc(doc(db, 'photos', photoId), { likes: increment(1) });
  };

  const handleDelete = async (photoId) => {
    if (!db) return;
    await deleteDoc(doc(db, 'photos', photoId));
    if (selectedPhoto?.id === photoId) setSelectedPhoto(null);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-stone-200 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-stone-900">청년부 사진첩</h2>
            <p className="text-xs text-stone-500">예배, 소모임, 교제 사진을 함께 공유해 보세요.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsOpenModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 flex items-center gap-2"
        >
          <Upload className="w-4 h-4" />
          사진 올리기
        </button>
      </div>

      {photos.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-stone-500 text-sm">
          아직 공유된 사진이 없습니다. 첫 사진을 올려보세요!
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {photos.map((photo) => (
            <article
              key={photo.id}
              className="bg-white rounded-2xl border border-stone-200 overflow-hidden flex flex-col"
            >
              <button
                type="button"
                onClick={() => setSelectedPhoto(photo)}
                className="aspect-[4/3] w-full overflow-hidden bg-stone-100"
              >
                <img
                  src={photo.imageData}
                  alt={photo.title}
                  className="w-full h-full object-cover hover:scale-105 transition-transform"
                />
              </button>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-bold text-stone-900 text-sm">{photo.title}</h3>
                  {photo.caption && (
                    <p className="text-xs text-stone-600 mt-1 whitespace-pre-line">{photo.caption}</p>
                  )}
                  <p className="text-[11px] text-stone-400 mt-2">작성자: {photo.author}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => handleLike(photo.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    {photo.likes || 0}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(photo.id)}
                    className="inline-flex items-center gap-1 text-xs text-stone-400 hover:text-rose-600 px-2 py-1.5 rounded-lg"
                    title="삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    삭제
                  </button>
                </div>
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
              <h3 className="font-bold text-stone-900">사진 공유하기</h3>
              <button type="button" onClick={() => setIsOpenModal(false)} className="p-1 text-stone-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block border-2 border-dashed border-stone-300 rounded-xl p-4 text-center cursor-pointer hover:border-indigo-400">
              {imageData ? (
                <img src={imageData} alt="미리보기" className="max-h-56 mx-auto rounded-lg object-contain" />
              ) : (
                <div className="py-6 text-sm text-stone-500">클릭해서 사진 선택 (모바일 카메라 가능)</div>
              )}
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>

            <input
              type="text"
              placeholder="제목 (예: 주일 셀 모임)"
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
              rows={3}
              placeholder="함께 나눌 한마디"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />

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
                disabled={uploading}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {uploading ? '업로드 중...' : '등록하기'}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setSelectedPhoto(null)}
        >
          <div className="max-w-3xl w-full space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="text-white/80 hover:text-white p-1"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <img
              src={selectedPhoto.imageData}
              alt={selectedPhoto.title}
              className="w-full max-h-[80vh] object-contain rounded-xl bg-black"
            />
            <p className="text-white text-sm font-semibold">{selectedPhoto.title}</p>
            {selectedPhoto.caption && <p className="text-white/80 text-xs">{selectedPhoto.caption}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
