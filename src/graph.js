export class Graph {
    constructor(directed = false, weighted = false) {
        this.directed = directed;
        this.weighted = weighted;
        this.adjacency = new Map();
    }

    addVertex(v) {
        if (this.adjacency.has(v)) throw new Error(`Вершина '${v}' уже существует`);
        this.adjacency.set(v, new Map());
    }

    addEdge(u, v, weight = null) {
        if (!this.adjacency.has(u) || !this.adjacency.has(v)) {
            throw new Error('Обе вершины должны существовать');
        }

        const w = this.weighted ? (weight != null ? weight : 1) : 1;

        if (this.adjacency.get(u).has(v)) {
            throw new Error(`Ребро '${u}' -> '${v}' уже существует`);
        }

        this.adjacency.get(u).set(v, w);

        if (!this.directed) {
            this.adjacency.get(v).set(u, w);
        }
    }

    static fromText(text) {
        const lines = text.split(/\r?\n/).map(s => s.trim()).filter(s => s);
        if (lines.length === 0) throw new Error('Файл пуст');

        const [dirStr, wStr] = lines[0].split(/\s+/);
        const directed = !!parseInt(dirStr);
        const weighted = !!parseInt(wStr);
        const graph = new Graph(directed, weighted);

        const vertexLine = lines[1];
        if (vertexLine) {
            const vertices = vertexLine.split(/\s+/);
            for (const v of vertices) graph.addVertex(v);
        }

        for (let i = 2; i < lines.length; i++) {
            const parts = lines[i].split(/\s+/);

            if (weighted) {
                if (parts.length < 3) throw new Error('В взвешенном графе ребро должно содержать u, v, w');
                const [u, v, w] = parts;
                graph.addEdge(u, v, parseInt(w));
            } else {
                if (parts.length < 2) throw new Error('В невзвешенном графе ребро должно содержать u, v');
                const [u, v] = parts;
                graph.addEdge(u, v);
            }
        }

        return graph;
    }

    *getAllPathsBetween(start, end) {
        if (!this.adjacency.has(start) || !this.adjacency.has(end)) {
            throw new Error('Обе вершины должны существовать');
        }

        if (start === end) {
            yield {
                type: 'finish',
                description: 'Начало и конец совпадают',
                result: [],
                highlightNodes: [],
                highlightEdges: []
            };
            return;
        }

        const allPaths = [];
        function* dfs(curr, end, path, visited, graph) {
            const newPath = [...path, curr];
            
            yield {
                type: 'enter',
                node: curr,
                path: newPath,
                description: `Зашли в ${curr}, путь: [${newPath}]`,
                highlightNodes: [curr],
                highlightEdges: []
            };
            
            if (curr === end) {
                allPaths.push([...newPath]);

                yield {
                    type: 'path_found',
                    path: newPath,
                    description: `Найден путь: [${newPath}]`,
                    highlightNodes: [...newPath],
                    highlightEdges: newPath.slice(0, -1).map((_, i) => ({ from: newPath[i], to: newPath[i+1] }))
                };

                yield {
                    type: 'backtrack',
                    node: curr,
                    description: `Возврат из ${curr}`,
                    highlightNodes: [curr],
                    highlightEdges: []
                };
                
                return;
            }

            const neighbors = graph.adjacency.get(curr);
            for (const [neighbor] of neighbors) {
                if (!visited.has(neighbor)) {
                    yield {
                        type: 'explore',
                        from: curr,
                        to: neighbor,
                        description: `Переход ${curr} → ${neighbor}`,
                        highlightNodes: [curr, neighbor],
                        highlightEdges: [{from: curr, to: neighbor}]
                    };

                    yield* dfs(neighbor, end, newPath, new Set([...visited, neighbor]), graph);
                }
            }

            yield {
                type: 'backtrack',
                node: curr,
                description: `Закончили обработку ${curr}`,
                highlightNodes: [curr],
                highlightEdges: []
            };
        }

        yield* dfs(start, end, [], new Set([start]), this);

        yield {
            type: 'finish',
            description: `Поиск завершён. Найдено ${allPaths.length} путей`,
            result: allPaths,
            paths: allPaths,
            highlightNodes: [],
            highlightEdges: []
        };
    }

    *getShortestDistancesTo(target) {
        if (!this.adjacency.has(target)) {
            throw new Error(`Вершина '${target}' не существует`);
        }

        const reverse = new Map();
        for (const v of this.adjacency.keys()) {
            reverse.set(v, new Map());
        }

        for (const [u, neighbors] of this.adjacency) {
            for (const [v, w] of neighbors) {
                reverse.get(v).set(u, w);
            }
        }

        const distances = new Map();
        const queue = [target];
        distances.set(target, 0);

        yield {
            type: 'bfs_init',
            queue: [...queue],
            distances: new Map(distances),
            description: `Старт BFS от ${target}, очередь: [${target}]`,
            highlightNodes: [target],
            highlightEdges: []
        };

        while (queue.length > 0) {
            const curr = queue.shift();

            yield {
                type: 'bfs_dequeue',
                current: curr,
                queue: [...queue],
                distances: new Map(distances),
                description: `Извлекли ${curr} (расст. ${distances.get(curr)})`,
                highlightNodes: [curr],
                highlightEdges: []
            };
            
            for (const [neighbor] of reverse.get(curr)) {
                if (!distances.has(neighbor)) {
                    distances.set(neighbor, distances.get(curr) + 1);
                    queue.push(neighbor);

                    yield {
                        type: 'bfs_enqueue',
                        from: curr,
                        to: neighbor,
                        queue: [...queue],
                        distances: new Map(distances),
                        description: `Добавили ${neighbor} (расст. ${distances.get(neighbor)})`,
                        highlightNodes: [curr, neighbor],
                        highlightEdges: [{from: neighbor, to: curr}]
                    };
                }
            }
        }

        yield {
            type: 'finish',
            description: 'BFS завершён',
            result: Object.fromEntries(distances),
            distances: Object.fromEntries(distances),
            highlightNodes: [],
            highlightEdges: []
        };
    }

    *getShortestPathFloyd(start, end) {
        if (!this.adjacency.has(start) || !this.adjacency.has(end)) {
            throw new Error('Обе вершины должны существовать');
        }

        const vertices = [...this.adjacency.keys()];
        const inf = Infinity;
        const d = new Map(vertices.map(u => [u, new Map(vertices.map(v => [v, inf]))]));
        const next = new Map(vertices.map(u => [u, new Map(vertices.map(v => [v, null]))]));

        for (const u of vertices) {
            d.get(u).set(u, 0);

            for (const [v, w] of this.adjacency.get(u)) {
                d.get(u).set(v, w);
                next.get(u).set(v, v);
            }
        }

        yield {
            type: 'floyd_init',
            description: 'Матрицы расстояний и next инициализированы',
            highlightNodes: [],
            highlightEdges: []
        };

        for (const k of vertices) {
            yield {
                type: 'floyd_k',
                k,
                description: `Промежуточная вершина k = ${k}`,
                highlightNodes: [k],
                highlightEdges: []
            };
            
            for (const i of vertices) {
                for (const j of vertices) {
                    const dik = d.get(i).get(k);
                    const dkj = d.get(k).get(j);

                    if (dik !== inf && dkj !== inf) {
                        const newDist = dik + dkj;

                        if (d.get(i).get(j) > newDist) {
                            d.get(i).set(j, newDist);
                            next.get(i).set(j, next.get(i).get(k));

                            yield {
                                type: 'floyd_update',
                                i, j, k, newDist,
                                description: `Улучшение: ${i} → ${j} через ${k}, новое расстояние = ${newDist}`,
                                highlightNodes: [i, k, j],
                                highlightEdges: [{from: i, to: k}, {from: k, to: j}]
                            };
                        }
                    }
                }
            }
        }

        for (const v of vertices) if (d.get(v).get(v) < 0) throw new Error('Отрицательный цикл');

        const distance = d.get(start).get(end);
        const path = [];
        if (distance !== inf) {
            let u = start;
            path.push(u);

            while (u !== end) {
                u = next.get(u).get(end);
                path.push(u);
            }
        }

        const pathEdges = path.length > 1
            ? path.slice(0, -1).map((_, i) => ({ from: path[i], to: path[i+1] }))
            : [];
        
        yield {
            type: 'finish',
            description: `Флойд завершён. Расстояние ${start} → ${end} = ${distance === Infinity ? '∞' : distance}`,
            result: { distance, path },
            distance: distance,
            path: path.length ? path : null,
            highlightNodes: path.length ? path : [],
            highlightEdges: path.length > 1 ? path.slice(0, -1).map((_, i) => ({ from: path[i], to: path[i+1] })) : []
        };
    }

    *getShortestPathsBellmanFord(start) {
        if (!this.directed) {
            throw new Error('Беллман-Форд только для орграфов');
        }
        if (!this.adjacency.has(start)) {
            throw new Error(`Вершина '${start}' не существует`);
        }

        const inf = Infinity;
        const d = new Map();
        const parent = new Map();

        for (const v of this.adjacency.keys()) {
            d.set(v, inf);
            parent.set(v, null);
        }

        d.set(start, 0);

        const edges = [];
        for (const [u, neighbors] of this.adjacency) {
            for (const [v, w] of neighbors) {
                edges.push({ u, v, w });
            }
        }

        yield {
            type: 'bellman_init',
            start,
            d: new Map(d),
            description: `Начало Беллмана-Форда от ${start}`,
            highlightNodes: [start],
            highlightEdges: []
        };

        const V = this.adjacency.size;
        for (let i = 0; i < V - 1; i++) {
            let updated = false;

            yield {
                type: 'bellman_iteration',
                iteration: i + 1,
                description: `Итерация ${i + 1}`,
                highlightNodes: [],
                highlightEdges: []
            };
            
            for (const { u, v, w } of edges) {
                if (d.get(u) !== inf && d.get(v) > d.get(u) + w) {
                    d.set(v, d.get(u) + w);
                    parent.set(v, u);
                    updated = true;

                    yield {
                        type: 'bellman_relax',
                        u, v, w,
                        newDist: d.get(v),
                        description: `Релаксация ${u} → ${v} (вес ${w}), d[${v}] = ${d.get(v)}`,
                        highlightNodes: [u, v],
                        highlightEdges: [{from: u, to: v}]
                    };
                }
            }

            if (!updated) {
                yield {
                    type: 'bellman_early_stop',
                    description: 'Досрочный выход',
                    highlightNodes: [],
                    highlightEdges: []
                };

                break;
            }
        }

        for (const { u, v, w } of edges) {
            if (d.get(u) !== inf && d.get(v) > d.get(u) + w) {
                throw new Error('Отрицательный цикл');
            }
        }

        const finalDistances = Object.fromEntries(d);
        yield {
            type: 'finish',
            description: 'Беллман-Форд завершён',
            result: { distances: finalDistances, parent: Object.fromEntries(parent) },
            distances: finalDistances,
            highlightNodes: [],
            highlightEdges: []
        };
    }

    *getAllShortestPathsDijkstra() {
        if (this.weighted) {
            for (const neighbors of this.adjacency.values()) {
                for (const w of neighbors.values()) {
                    if (w < 0) {
                        throw new Error('Отрицательные веса недопустимы');
                    }
                }
            }
        }

        const vertices = [...this.adjacency.keys()];
        const allDist = {};
        const allParent = {};

        for (const start of vertices) {
            yield {
                type: 'dijkstra_start',
                start,
                description: `Запуск Дейкстры из ${start}`,
                highlightNodes: [start],
                highlightEdges: []
            };
            
            const { distances, parent } = yield* this._dijkstraFromVertex(start);

            allDist[start] = distances;
            allParent[start] = parent;
        }

        yield {
            type: 'finish',
            description: 'Все пары обработаны',
            result: { allDist, allParent },
            allDist: allDist,
            highlightNodes: [],
            highlightEdges: []
        };
    }

    *_dijkstraFromVertex(start) {
        const inf = Infinity;
        const d = new Map();
        const parent = new Map();
        const processed = new Set();

        for (const v of this.adjacency.keys()) {
            d.set(v, inf); parent.set(v, null);
        }

        d.set(start, 0);

        const pq = [{ dist: 0, vertex: start }];

        yield {
            type: 'dijkstra_init',
            start,
            d: new Map(d),
            pq: [...pq],
            description: `Инициализация: d[${start}] = 0`,
            highlightNodes: [start],
            highlightEdges: []
        };

        while (pq.length > 0) {
            pq.sort((a, b) => a.dist - b.dist);

            const { dist: currDist, vertex: u } = pq.shift();

            if (processed.has(u)) continue;
            processed.add(u);

            yield {
                type: 'dijkstra_extract',
                u, currDist,
                d: new Map(d),
                processed: new Set(processed),
                description: `Извлекли ${u} (расст. ${currDist})`,
                highlightNodes: [u],
                highlightEdges: []
            };

            for (const [v, w] of this.adjacency.get(u)) {
                if (processed.has(v)) continue;

                const newDist = currDist + w;

                if (newDist < d.get(v)) {
                    d.set(v, newDist);
                    parent.set(v, u);
                    pq.push({ dist: newDist, vertex: v });

                    yield {
                        type: 'dijkstra_relax',
                        u, v, w, newDist,
                        d: new Map(d),
                        description: `Релаксация ${u} → ${v} (вес ${w}), d[${v}] = ${newDist}`,
                        highlightNodes: [u, v],
                        highlightEdges: [{from: u, to: v}]
                    };
                }
            }
        }

        return {
            distances: Object.fromEntries(d),
            parent: Object.fromEntries(parent)
        };
    }
}
