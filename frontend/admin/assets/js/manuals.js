/**
 * manuals.js
 * Manufacturing Manual Intelligence Assistant - Manual Management & Upload Controller
 * Handles PDF drag-and-drop, multipart upload, processing status, and table listing.
 */

'use strict';

document.addEventListener('DOMContentLoaded', () => {
    initManualsModule();
});

function initManualsModule() {
    initDropzone();
    loadManuals();
}

/**
 * Configure drag and drop PDF uploader
 */
function initDropzone() {
    const dropzone = document.getElementById('manual-dropzone');
    const fileInput = document.getElementById('manual-file-input');
    const fileListPreview = document.getElementById('selected-file-name');
    const uploadBtn = document.getElementById('start-upload-btn');
    const machineSelect = document.getElementById('upload-machine-select');

    if (!dropzone || !fileInput) return;

    // Click to select file
    dropzone.addEventListener('click', () => fileInput.click());

    // Drag over / leave states
    ['dragenter', 'dragover'].forEach((eventName) => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.add('dragover');
        });
    });

    ['dragleave', 'drop'].forEach((eventName) => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.remove('dragover');
        });
    });

    // Handle dropped files
    dropzone.addEventListener('drop', (e) => {
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            handleSelectedFile(files[0]);
        }
    });

    // Handle file picker selection
    fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files.length > 0) {
            handleSelectedFile(fileInput.files[0]);
        }
    });

    function handleSelectedFile(file) {
        if (!file.name.toLowerCase().endsWith('.pdf')) {
            alert('Please select a valid PDF file (.pdf). Other formats are not supported for manual ingestion.');
            fileInput.value = '';
            if (fileListPreview) fileListPreview.textContent = '';
            if (uploadBtn) uploadBtn.disabled = true;
            return;
        }

        // Max 50MB check
        if (file.size > 50 * 1024 * 1024) {
            alert('File exceeds maximum allowed size of 50 MB.');
            fileInput.value = '';
            return;
        }

        if (fileListPreview) {
            const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
            fileListPreview.innerHTML = `
                <div class="alert alert-info py-2 px-3 mt-3 d-flex align-items-center justify-content-between">
                    <div>
                        <i class="bi bi-file-earmark-pdf-fill text-danger me-2"></i>
                        <strong>${file.name}</strong> (${sizeMB} MB)
                    </div>
                    <span class="badge bg-success">Ready for ingestion</span>
                </div>
            `;
        }

        if (uploadBtn) uploadBtn.disabled = false;
    }

    // Upload button click
    uploadBtn?.addEventListener('click', async () => {
        if (!fileInput.files || fileInput.files.length === 0) return;

        const file = fileInput.files[0];
        const machineId = machineSelect?.value || '';

        const formData = new FormData();
        formData.append('manual_file', file);
        formData.append('machine_id', machineId);

        uploadBtn.disabled = true;
        uploadBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Uploading to Django API...';

        const res = await window.MMA_API.manuals.upload(formData);

        uploadBtn.disabled = false;
        uploadBtn.innerHTML = '<i class="bi bi-cloud-arrow-up-fill me-2"></i>Upload &amp; Trigger AI Ingestion';

        if (res.ok) {
            alert('Manual uploaded successfully! Document ingestion and chunking queued in backend.');
            fileInput.value = '';
            if (fileListPreview) fileListPreview.innerHTML = '';
            loadManuals();
        } else {
            alert(res.error || 'Awaiting Django REST API endpoint: POST /api/manuals/upload/');
        }
    });
}

/**
 * Load list of manuals
 */
async function loadManuals() {
    const tableBody = document.getElementById('manuals-table-body');
    if (!tableBody) return;

    const res = await window.MMA_API.manuals.list();

    if (res.isPendingContract) {
        window.MMA_API.notifyContractPending('manuals-notice-container', 'Manual Management');
    }

    const manuals = (res.ok && res.data && Array.isArray(res.data)) ? res.data : [
        {
            id: 'MAN-901',
            title: 'Haas UMC-750 Operator & Maintenance Manual',
            filename: 'haas_umc750_manual_v3.pdf',
            machine: 'Haas UMC-750 (MCH-001)',
            pages: 348,
            chunks: 612,
            status: 'operational', // indexed
            statusLabel: 'Indexed & Ready',
            uploadedAt: '2026-10-24 14:20'
        },
        {
            id: 'MAN-902',
            title: 'Schuler ABL-500 Hydraulic Safety & Troubleshooting',
            filename: 'schuler_press_safety_guide.pdf',
            machine: 'Schuler ABL-500 (MCH-002)',
            pages: 182,
            chunks: 310,
            status: 'operational',
            statusLabel: 'Indexed & Ready',
            uploadedAt: '2026-10-25 09:15'
        },
        {
            id: 'MAN-903',
            title: 'Fanuc ARC Mate 120iD Controller Guide',
            filename: 'fanuc_arc_mate_controller.pdf',
            machine: 'Fanuc ARC Mate 120iD (MCH-003)',
            pages: 240,
            chunks: 420,
            status: 'processing',
            statusLabel: 'Extracting Chunks...',
            uploadedAt: '2026-10-31 08:45'
        },
        {
            id: 'MAN-904',
            title: 'Trumpf TruLaser 3030 Optics Calibration Spec',
            filename: 'trulaser_3030_optics_spec.pdf',
            machine: 'Trumpf TruLaser 3030 (MCH-004)',
            pages: 94,
            chunks: 0,
            status: 'pending',
            statusLabel: 'Queued for Embedding',
            uploadedAt: '2026-10-31 10:12'
        }
    ];

    renderManualsTable(manuals);
}

function renderManualsTable(manuals) {
    const tableBody = document.getElementById('manuals-table-body');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    manuals.forEach((m) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <div class="fw-semibold text-white d-flex align-items-center gap-2">
                    <i class="bi bi-file-earmark-pdf-fill text-danger fs-5"></i>
                    <div>
                        <div>${m.title}</div>
                        <small class="text-muted">${m.filename}</small>
                    </div>
                </div>
            </td>
            <td><span class="text-info">${m.machine}</span></td>
            <td>${m.pages} pgs</td>
            <td>
                <span class="badge bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle">
                    ${m.chunks} chunks
                </span>
            </td>
            <td>
                <span class="status-pill status-${m.status}">
                    ${m.statusLabel}
                </span>
            </td>
            <td><small class="text-muted">${m.uploadedAt}</small></td>
            <td class="text-end">
                <a href="manual-details.html?id=${m.id}" class="btn btn-sm btn-outline-info me-1" title="View Extraction Details">
                    <i class="bi bi-eye"></i> Details
                </a>
                <button class="btn btn-sm btn-outline-danger" title="Delete Manual">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

