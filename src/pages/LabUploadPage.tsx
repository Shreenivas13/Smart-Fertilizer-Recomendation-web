import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, FileText, FileUp, Info, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n';
import {
  deleteUploadedReport,
  fetchFarmerFarms,
  fetchUploadedReports,
  getPrivateReportSignedUrl,
  uploadLabReportFile,
} from '../services/apiService';
import type { Farm, UploadedReport } from '../types/domain';
import { validateUploadFile } from '../utils/validation';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function LabUploadPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [farms, setFarms] = useState<Farm[]>([]);
  const [reports, setReports] = useState<UploadedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [farmId, setFarmId] = useState<string>('');
  const [labName, setLabName] = useState('');
  const [notes, setNotes] = useState('');

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<UploadedReport | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [farmList, reportList] = await Promise.all([
          fetchFarmerFarms(user.id),
          fetchUploadedReports(user.id),
        ]);
        if (!active) return;
        setFarms(farmList);
        setReports(reportList);
        setFarmId(farmList[0]?.id ?? '');
      } catch (err) {
        if (active) showToast(err instanceof Error ? err.message : 'Failed to load uploads.', 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [showToast, user]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    const err = validateUploadFile(file);
    if (err) {
      showToast(err, 'error');
      e.target.value = '';
      return;
    }
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setSelectedFile(file);
    setLocalPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      showToast('Please select a PDF or image lab report first.', 'error');
      return;
    }
    setUploading(true);
    try {
      if (!user) return;
      const created = await uploadLabReportFile({
        farmerId: user.id,
        file: selectedFile,
        farmId: farmId || null,
        labName,
        notes,
      });
      setReports((prev) => [created, ...prev]);
      setSelectedFile(null);
      setLabName('');
      setNotes('');
      showToast('Lab report securely uploaded to private storage.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handlePreview = async (rep: UploadedReport) => {
    try {
      const signed = await getPrivateReportSignedUrl(rep.file_path);
      setPreviewUrl(signed);
      setPreviewMime(rep.mime_type);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Preview unavailable.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteUploadedReport(deleteTarget);
      setReports((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast('Uploaded report removed.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-agri-deep">{t.nav.uploadReport}</h1>
          <p className="text-sm text-slate-600">
            Securely archive your Soil Health Card PDF or photograph (max 5 MB) in private storage.
          </p>
        </div>

        {/* Honest Manual Transcription Notice */}
        <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-950 sm:text-sm">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
          <div>
            <p className="font-bold">Manual Laboratory Value Entry Required</p>
            <p className="mt-1 text-xs">
              Uploaded laboratory reports are stored privately for your reference and visual preview. Automatic OCR extraction is not active — please manually enter the exact Nitrogen, Phosphorus, Potassium, pH, and testing methods printed on your report into the Soil Analysis form.
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Upload Form */}
          <form onSubmit={handleUpload} className="agri-card p-6 lg:col-span-5 space-y-4 h-fit">
            <h2 className="flex items-center gap-2 text-base font-bold text-agri-deep">
              <FileUp className="h-4 w-4" />
              Upload Soil Lab Document
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Select File (PDF, JPG, PNG, WEBP — Max 5 MB) *
              </label>
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={handleFilePick}
                className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-emerald-50 file:px-4 file:py-2 file:text-xs file:font-bold file:text-agri-deep hover:file:bg-emerald-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Associated Farm</label>
              <select
                value={farmId}
                onChange={(e) => setFarmId(e.target.value)}
                className="agri-input mt-1"
              >
                <option value="">General / Unassigned</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.farm_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Laboratory / KVK Name (Optional)
              </label>
              <input
                type="text"
                value={labName}
                onChange={(e) => setLabName(e.target.value)}
                className="agri-input mt-1"
                placeholder="e.g. KVK Baramati Soil Testing Lab"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Notes (Optional)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="agri-input mt-1"
                placeholder="Sample collection date or plot reference..."
              />
            </div>

            <button type="submit" disabled={uploading || !selectedFile} className="agri-btn-primary w-full">
              {uploading ? t.common.loading : 'Upload Securely'}
            </button>
          </form>

          {/* Stored Reports & Preview */}
          <div className="lg:col-span-7 space-y-4">
            {previewUrl && (
              <div className="agri-card p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-agri-deep">Document Preview</span>
                  <div className="flex items-center gap-3">
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-agri-forest hover:underline"
                    >
                      Open in New Tab <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setPreviewUrl(null)}
                      className="text-xs font-semibold text-slate-500"
                    >
                      Close
                    </button>
                  </div>
                </div>
                {previewMime === 'application/pdf' ? (
                  <iframe
                    src={previewUrl}
                    title="Uploaded Soil Report PDF Preview"
                    className="h-80 w-full rounded-xl border border-emerald-100"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="Uploaded Soil Report Preview"
                    className="max-h-80 w-full rounded-xl object-contain bg-slate-50"
                  />
                )}
              </div>
            )}

            {loading ? (
              <LoadingSpinner />
            ) : reports.length === 0 ? (
              <div className="agri-card p-10 text-center text-sm text-slate-500">
                No laboratory reports uploaded yet.
              </div>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className="agri-card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-agri-deep">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-agri-deep">{rep.file_name}</p>
                      <p className="text-xs text-slate-500">
                        {(rep.file_size_bytes / 1024).toFixed(1)} KB •{' '}
                        {rep.lab_name || 'Soil Laboratory'} •{' '}
                        {new Date(rep.uploaded_at).toLocaleDateString()}
                      </p>
                      <span className="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        Manual entry required into Soil Analysis
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePreview(rep)}
                      className="agri-btn-secondary py-1.5 px-3 text-xs"
                    >
                      Preview
                    </button>
                    <Link
                      to={`/soil-analysis?reportId=${rep.id}`}
                      className="agri-btn-primary py-1.5 px-3 text-xs"
                    >
                      Enter Values
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rep)}
                      className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                      aria-label="Delete report"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.common.confirmDelete}
        message={`Remove "${deleteTarget?.file_name}" from private storage?`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}
