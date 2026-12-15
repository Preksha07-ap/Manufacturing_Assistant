/**
 * analytics.js
 * Phase 2 – Analytics & Overview Module
 * Renders Chart.js charts from live Preksha API data
 */

'use strict';

const AnalyticsModule = {
    charts: {},

    async init() {
        await this.loadOverview();
        await this.loadTrendChart();
    },

    /* ── Overview KPIs ── */
    async loadOverview() {
        const res = await MMA_API.analytics.overview();
        if (!res.ok) return;
        const d = res.data;

        const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val ?? '—'; };
        set('stat-total-products',    d.total_products);
        set('stat-total-inspections', d.total_inspections);
        set('stat-normal-count',      d.normal_count);
        set('stat-defective-count',   d.defective_count);
        set('stat-pending-reviews',   d.pending_reviews);
        set('stat-defect-rate',       d.defect_rate != null ? d.defect_rate.toFixed(1) + '%' : '—');

        this.renderDistributionChart(d.normal_count || 0, d.defective_count || 0);
        this.renderStatusChart(d);
    },

    /* ── 30-day Trend ── */
    async loadTrendChart() {
        const res = await MMA_API.analytics.trends();
        if (!res.ok) return;
        const data = res.data;

        const labels  = (data.labels  || data.dates   || []);
        const normal  = (data.normal  || data.normals || []);
        const defective = (data.defective || data.defectives || []);

        const ctx = document.getElementById('chart-trend')?.getContext('2d');
        if (!ctx) return;

        if (this.charts.trend) this.charts.trend.destroy();
        this.charts.trend = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Normal',
                        data: normal,
                        borderColor: '#22c55e',
                        backgroundColor: 'rgba(34,197,94,0.08)',
                        tension: 0.4,
                        fill: true,
                        pointRadius: 3
                    },
                    {
                        label: 'Defective',
                        data: defective,
                        borderColor: '#ef4444',
                        backgroundColor: 'rgba(239,68,68,0.08)',
                        tension: 0.4,
                        fill: true,
                        pointRadius: 3
                    }
                ]
            },
            options: chartOptions('Inspection Trend (Last 30 Days)')
        });
    },

    /* ── Normal vs Defective Doughnut ── */
    renderDistributionChart(normal, defective) {
        const ctx = document.getElementById('chart-distribution')?.getContext('2d');
        if (!ctx) return;

        if (this.charts.dist) this.charts.dist.destroy();
        this.charts.dist = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Normal', 'Defective'],
                datasets: [{
                    data: [normal, defective],
                    backgroundColor: ['rgba(34,197,94,0.75)', 'rgba(239,68,68,0.75)'],
                    borderColor:     ['#22c55e', '#ef4444'],
                    borderWidth: 2
                }]
            },
            options: {
                ...chartOptions('Result Distribution'),
                cutout: '65%',
                plugins: {
                    legend: { position: 'bottom', labels: { color: '#a89060', font: { family: 'Inter', size: 12 } } },
                    title: { display: true, text: 'Normal vs Defective', color: '#F5EBE0', font: { size: 14, family: 'Inter' } }
                }
            }
        });
    },

    /* ── Status Breakdown Bar ── */
    renderStatusChart(d) {
        const ctx = document.getElementById('chart-status')?.getContext('2d');
        if (!ctx) return;

        if (this.charts.status) this.charts.status.destroy();
        this.charts.status = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Pending Review', 'Approved', 'Rejected', 'Needs Further'],
                datasets: [{
                    label: 'Inspections',
                    data: [
                        d.pending_reviews   || 0,
                        d.approved_count    || 0,
                        d.rejected_count    || 0,
                        d.needs_further_count || 0
                    ],
                    backgroundColor: [
                        'rgba(245,158,11,0.6)',
                        'rgba(34,197,94,0.6)',
                        'rgba(239,68,68,0.6)',
                        'rgba(139,92,246,0.6)'
                    ],
                    borderColor: ['#F59E0B','#22c55e','#ef4444','#8B5CF6'],
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: chartOptions('Inspection Status Breakdown')
        });
    }
};

/* ── Shared Chart.js defaults ── */
function chartOptions(title = '') {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { position: 'top', labels: { color: '#a89060', font: { family: 'Inter', size: 12 } } },
            title:  { display: !!title, text: title, color: '#F5EBE0', font: { size: 14, family: 'Inter', weight: '600' } }
        },
        scales: {
            x: { ticks: { color: '#a89060', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
            y: { ticks: { color: '#a89060', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
        }
    };
}

window.AnalyticsModule = AnalyticsModule;

