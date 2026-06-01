import { Graph } from './graph.js';

import './style.css';

const nodeBackgroundColor = '#e6e6e6';
const nodeBorderColor = '#3a3a3a';
const edgeColor = '#848484';
const nodeBackgroundHighlight = '#FFA500';
const nodeBorderHighlight = '#D2691E';
const edgeHighlight = '#FFA500';

const fileInput = document.querySelector('.file-input');
const algorithmSelect = document.querySelector('.algorithm-select');

const vertexInput1 = document.getElementById('vertex-input-one');
const vertexInput2 = document.getElementById('vertex-input-two');
const vertexInputGroup1 = document.getElementById('vertex-input-group-one');
const vertexInputGroup2 = document.getElementById('vertex-input-group-two');

const runButton = document.querySelector('.run-button');
const stepButton = document.querySelector('.step-button');
const autoButton = document.querySelector('.auto-button');
const resetButton = document.querySelector('.reset-button');
const speed2xButton = document.querySelector('.speed-2x-button');
const speed4xButton = document.querySelector('.speed-4x-button');

const stepBox = document.querySelector('.step-box');
const dataBox = document.querySelector('.data-box');

const graphContainer = document.querySelector('.graph-network');

let graph = null;
let network = null;
let nodesData = null;
let edgesData = null;
let generator = null;
let autoInterval = null;
let isRunning = false;

let speedFactor = 1;

const options = {
    physics: { solver: 'forceAtlas2Based' },
    interaction: { dragNodes: true, dragView: true, zoomView: true },
    nodes: { font: { size: 24, face: 'Arial' } },
    edges: {
        font: { size: 20, align: 'top', },
        arrows: { to: { enabled: false } }
    }
};

function getGraphData(graph) {
    const nodes = [];
    const edges = [];

    for (const [v] of graph.adjacency) {
        nodes.push({
            id: v,
            label: v,
            color: { background: nodeBackgroundColor, border: nodeBorderColor }
        });
    }

    const edgeSet = new Set();

    for (const [u, neighbors] of graph.adjacency) {
        for (const [v, w] of neighbors) {
            let edgeId;

            if (graph.directed) {
                edgeId = `${u}->${v}`;
            } else {
                edgeId = [u, v].sort().join('-');
            }

            if (!edgeSet.has(edgeId)) {
                edges.push({
                    id: edgeId,
                    from: u,
                    to: v,
                    label: graph.weighted ? String(w) : '',
                    color: { color: edgeColor },
                    width: 2
                });

                edgeSet.add(edgeId);
            }
        }
    }

    return {
        nodes: new vis.DataSet(nodes),
        edges: new vis.DataSet(edges)
    };
}

fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];

    if (!file) return;

    const text = await file.text();

    try {
        graph = Graph.fromText(text);
        const graphData = getGraphData(graph);

        if (network) {
            network.setData({
                nodes: graphData.nodes,
                edges: graphData.edges
            });
            network.setOptions({
                edges: {
                    arrows: { to: { enabled: graph.directed } },
                    font: { size: 20, align: 'top', }
                }
            });
        } else {
            network = new vis.Network(
                graphContainer,
                { nodes: graphData.nodes, edges: graphData.edges },
                {
                    ...options,
                    edges: {
                        arrows: { to: { enabled: graph.directed } },
                        font: { size: 20, align: 'top', }
                    }
                }
            );
        }

        network.once('stabilized', () => {
            const currentScale = network.getScale();
            network.moveTo({ scale: currentScale * 1.25 });
        });

        resetAlgorithm();
        runButton.disabled = false;
        stepBox.textContent = 'Граф загружен. Выберите алгоритм и нажмите «Запустить».';
    } catch (err) {
        alert('Ошибка загрузки графа: ' + err.message);
    }
});

algorithmSelect.addEventListener('change', () => {
    const algorithm = algorithmSelect.value;

    vertexInput1.value = '';
    vertexInput2.value = '';

    switch (algorithm) {
        case 'dfs':
            vertexInputGroup1.style.display = 'flex';
            vertexInputGroup1.querySelector('label').textContent = 'Начальная вершина';
            vertexInputGroup2.style.display = 'flex';
            vertexInputGroup2.querySelector('label').textContent = 'Конечная вершина';
            break;
        case 'bfs':
            vertexInputGroup1.style.display = 'flex';
            vertexInputGroup1.querySelector('label').textContent = 'Целевая вершина';
            vertexInputGroup2.style.display = 'none';
            break;
        case 'floyd':
            vertexInputGroup1.style.display = 'flex';
            vertexInputGroup1.querySelector('label').textContent = 'Начальная вершина';
            vertexInputGroup2.style.display = 'flex';
            vertexInputGroup2.querySelector('label').textContent = 'Конечная вершина';
            break;
        case 'bellman':
            vertexInputGroup1.style.display = 'flex';
            vertexInputGroup1.querySelector('label').textContent = 'Начальная вершина';
            vertexInputGroup2.style.display = 'none';
            break;
        case 'dijkstra':
            vertexInputGroup1.style.display = 'none';
            vertexInputGroup2.style.display = 'none';
            break;
    }

    resetAlgorithm();
});

function startGenerator() {
    if (!graph) return;

    const algorithm = algorithmSelect.value;
    const vertex1 = vertexInput1.value.trim();
    const vertex2 = vertexInput2.value.trim();

    let start, end, target;

    try {
        switch (algorithm) {
            case 'dfs':
                start = vertex1;
                end = vertex2;
                if (!start || !end) {
                    throw new Error('Укажите начальную и конечную вершины');
                }
                generator = graph.getAllPathsBetween(start, end);
                break;
            case 'bfs':
                target = vertex1;
                if (!target) {
                    throw new Error('Укажите целевую вершину');
                }
                generator = graph.getShortestDistancesTo(target);
                break;
            case 'floyd':
                start = vertex1;
                end = vertex2;
                if (!start || !end) {
                    throw new Error('Укажите начальную и конечную вершины');
                }
                generator = graph.getShortestPathFloyd(start, end);
                break;
            case 'bellman':
                start = vertex1;
                if (!start) {
                    throw new Error('Укажите начальную вершину');
                }
                generator = graph.getShortestPathsBellmanFord(start);
                break;
            case 'dijkstra':
                generator = graph.getAllShortestPathsDijkstra();
                break;
            default:
                throw new Error('Неизвестный алгоритм');
        }

        isRunning = true;
        disableButtons(false);

        stepBox.textContent = 'Алгоритм запущен. Нажмите «Шаг вперёд» или «Авто».';
        dataBox.innerHTML = '';

        doStep();
    } catch (err) {
        alert(err.message);
    }
}

function doStep() {
    if (!generator) return;

    try {
        const { value, done } = generator.next();

        if (done) {
            finishAlgorithm();
            return;
        }

        applyStep(value);
    } catch (err) {
        alert('Ошибка выполнения: ' + err.message);

        finishAlgorithm();
    }
}

function applyStep(state) {
    stepBox.textContent = state.description || '';

    const allNodes = network.body.data.nodes;
    allNodes.forEach(node => {
        const color = state.highlightNodes?.includes(node.id)
            ? { background: nodeBackgroundHighlight, border: nodeBorderHighlight }
            : { background: nodeBackgroundColor, border: nodeBorderColor };

        allNodes.update({ id: node.id, color });
    });

    const highlightEdgesSet = new Set();
    if (state.highlightEdges) {
        for (const e of state.highlightEdges) {
            const edgeId = graph.directed
                ? `${e.from}->${e.to}`
                : [e.from, e.to].sort().join('-');

            highlightEdgesSet.add(edgeId);
        }
    }
    
    const allEdges = network.body.data.edges;
    allEdges.forEach(edge => {
        const isHighlighted = highlightEdgesSet.has(edge.id);

        allEdges.update({
            id: edge.id,
            color: { color: isHighlighted ? edgeHighlight : edgeColor },
            width: isHighlighted ? 3 : 2
        });
    });

    updateDataBox(state);
}

function updateDataBox(state) {
    let html = '';

    if (state.distances) {
        html += '<strong>Расстояния:</strong><br>';

        for (const [v, d] of Object.entries(state.distances)) {
            html += `${v}: ${d === Infinity ? '∞' : d}<br>`;
        }

        html += '<br>';
    }

    if (state.distance !== undefined) {
        html += `<strong>Расстояние:</strong> ${state.distance === Infinity ? '∞' : state.distance}<br>`;

        if (state.path && state.path.length > 0) {
            html += `<strong>Путь:</strong> ${state.path.join(' → ')}<br>`;
        } else {
            html += '<strong>Путь:</strong> не существует<br>';
        }

        html += '<br>';
    }

    if (state.paths) {
        if (state.paths.length === 0) {
            html += '<strong>Путей не найдено</strong><br>';
        } else {
            html += `<strong>Найдено ${state.paths.length} путей:</strong><br>`;

            state.paths.forEach((path, idx) => {
                html += `${idx + 1}: ${path.join(' → ')}<br>`;
            });
        }

        html += '<br>';
    }

    if (state.allDist) {
        html += '<strong>Кратчайшие расстояния между всеми парами:</strong><br>';

        const vertices = Object.keys(state.allDist).sort();

        html += '<table style="border-collapse:collapse;"><tr><th></th>';

        for (const v of vertices) {
            html += `<th style="padding:2px 4px;">${v}</th>`;
        }

        html += '</tr>';

        for (const u of vertices) {
            html += `<tr><th style="padding:2px 4px;">${u}</th>`;

            for (const v of vertices) {
                const d = state.allDist[u]?.[v];
                const text = d === undefined ? '-' : (d === Infinity ? '∞' : d);

                html += `<td style="padding:2px 4px; text-align:center;">${text}</td>`;
            }
            
            html += '</tr>';
        }

        html += '</table><br>';
    }

    if (state.queue) {
        html += '<strong>Очередь:</strong> [' + state.queue.join(', ') + ']<br>';
    }

    if (state.path && state.distance === undefined) {
        html += '<strong>Текущий путь:</strong> [' + state.path.join(' → ') + ']<br>';
    }

    if (state.d) {
        html += '<strong>Расстояния (d):</strong><br>';

        for (const [v, d] of Object.entries(state.d)) {
            html += `${v}: ${d === Infinity ? '∞' : d}<br>`;
        }
    }

    if (state.pq) {
        html += '<strong>Очередь с приоритетом:</strong><br>';
        html += state.pq.map(e => `${e.vertex}(${e.dist})`).join(', ') + '<br>';
    }

    if (state.processed) {
        html += '<strong>Обработано:</strong> {' + [...state.processed].join(', ') + '}<br>';
    }

    dataBox.innerHTML = html || '';
}

function finishAlgorithm() {
    isRunning = false;

    if (autoInterval) {
        clearInterval(autoInterval);
        autoInterval = null;
    }

    setAutoMode(false);
    disableButtons(true);
    resetButton.disabled = false;

    speed2xButton.disabled = true;
    speed4xButton.disabled = true;
    speed2xButton.classList.remove('active');
    speed4xButton.classList.remove('active');
    speedFactor = 1;

    stepBox.textContent += ' (Завершено)';
}

function resetAlgorithm() {
    if (autoInterval) {
        clearInterval(autoInterval);
        autoInterval = null;
    }
    
    if (generator) generator.return?.();
    generator = null;

    isRunning = false;
    disableButtons(true);
    setAutoMode(false);

    speed2xButton.disabled = true;
    speed4xButton.disabled = true;
    speed2xButton.classList.remove('active');
    speed4xButton.classList.remove('active');
    speedFactor = 1;

    stepBox.textContent = graph ? 'Готово к запуску' : 'Загрузите граф';
    dataBox.innerHTML = '';

    if (network) {
        const allNodes = network.body.data.nodes;
        allNodes.forEach(node => allNodes.update({
            id: node.id,
            color: { background: nodeBackgroundColor, border: nodeBorderColor }
        }));

        const allEdges = network.body.data.edges;
        allEdges.forEach(edge => allEdges.update({
            id: edge.id,
            color: { color: edgeColor },
            width: 2
        }));
    }
}

function disableButtons(disable) {
    runButton.disabled = !disable;
    stepButton.disabled = disable;
    autoButton.disabled = disable;
    resetButton.disabled = disable;
}

function setAutoMode(active) {
    if (active) {
        autoButton.textContent = speedFactor > 1 ? `⏸ Авто x${speedFactor}` : '⏸ Авто';
        stepButton.disabled = true;
        speed2xButton.disabled = false;
        speed4xButton.disabled = false;
    } else {
        autoButton.textContent = '▶ Авто';
        stepButton.disabled = !isRunning;
        speed2xButton.disabled = true;
        speed4xButton.disabled = true;
        speed2xButton.classList.remove('active');
        speed4xButton.classList.remove('active');
        speedFactor = 1;
    }
}

function restartAutoInterval() {
    if (autoInterval) clearInterval(autoInterval);
    if (!generator || !isRunning) return;
    const delay = 1000 / speedFactor;
    autoInterval = setInterval(() => {
        if (!generator) {
            clearInterval(autoInterval);
            autoInterval = null;
            setAutoMode(false);
            return;
        }
        doStep();
    }, delay);
}

function toggleAutoMode() {
    if (!generator) return;

    if (autoInterval) {
        clearInterval(autoInterval);
        autoInterval = null;
        setAutoMode(false);
    } else {
        speedFactor = 1;
        speed2xButton.classList.remove('active');
        speed4xButton.classList.remove('active');
        speed2xButton.disabled = false;
        speed4xButton.disabled = false;
        setAutoMode(true);
        restartAutoInterval();
    }
}

runButton.addEventListener('click', startGenerator);
stepButton.addEventListener('click', doStep);
autoButton.addEventListener('click', toggleAutoMode);
resetButton.addEventListener('click', resetAlgorithm);

speed2xButton.addEventListener('click', () => {
    if (!autoInterval) return;
    speedFactor = 2;
    speed2xButton.classList.add('active');
    speed4xButton.classList.remove('active');
    autoButton.textContent = '⏸ Авто x2';
    restartAutoInterval();
});

speed4xButton.addEventListener('click', () => {
    if (!autoInterval) return;
    speedFactor = 4;
    speed4xButton.classList.add('active');
    speed2xButton.classList.remove('active');
    autoButton.textContent = '⏸ Авто x4';
    restartAutoInterval();
});

algorithmSelect.dispatchEvent(new Event('change'));
disableButtons(true);
runButton.disabled = true;
