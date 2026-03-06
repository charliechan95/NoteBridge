import { NoteEvent, NoteDuration } from './music';

// Constants for heuristic detection
const BINARY_THRESHOLD = 100; // Lower threshold to catch faint lines
const NOTE_HEAD_ASPECT_RATIO_MIN = 0.5;
const NOTE_HEAD_ASPECT_RATIO_MAX = 2.5;
const NOTE_HEAD_FILL_RATIO_THRESHOLD = 0.35;

interface Blob {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    pixels: number; // Count of black pixels
    id: number;
}

interface Stave {
    topY: number;
    bottomY: number;
    lines: number[]; // Y-coordinates of the 5 lines
    lineSpacing: number; // Average spacing between lines
}

interface DetectedNote extends NoteEvent {
    x: number;
    y: number;
}

export async function analyzeSheetMusic(file: File): Promise<{
    notes: NoteEvent[];
    timeSignature: string;
    keySignature: string;
    title: string;
}> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const result = e.target?.result as string;
            if (!result || !result.startsWith('data:image/')) {
                 reject(new Error("Invalid file format. Please upload an image file (PNG, JPG, JPEG). PDF and other formats are not supported."));
                 return;
            }

            const img = new Image();
            img.onload = () => {
                try {
                    const result = processImage(img);
                    resolve(result);
                } catch (err) {
                    reject(err instanceof Error ? err : new Error(String(err)));
                }
            };
            img.onerror = () => reject(new Error("Failed to load image. The file may be corrupted or format is unsupported."));
            img.src = result;
        };
        reader.onerror = () => reject(new Error("Failed to read file."));
        reader.readAsDataURL(file);
    });
}

function processImage(img: HTMLImageElement): {
    notes: NoteEvent[];
    timeSignature: string;
    keySignature: string;
    title: string;
} {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    const width = canvas.width;
    const height = canvas.height;

    // 1. Binarize
    const binary = new Uint8Array(width * height); // 1 = black, 0 = white
    for (let i = 0; i < width * height; i++) {
        // Simple grayscale: (R+G+B)/3
        const r = data[i * 4];
        const g = data[i * 4 + 1];
        const b = data[i * 4 + 2];
        const avg = (r + g + b) / 3;
        binary[i] = avg < BINARY_THRESHOLD ? 1 : 0;
    }

    // 2. Detect Staves
    const staves = detectStaves(binary, width, height);
    if (staves.length === 0) {
        // Fallback: if no staves found, maybe threshold was too aggressive?
        // But for now, just return empty or throw
        console.warn("No staves detected with custom algorithm.");
        return {
            title: "No Staves Detected",
            timeSignature: "4/4",
            keySignature: "C Major",
            notes: []
        };
    }

    // 3. Detect Notes
    // Remove staff lines from binary image to isolate symbols
    const symbolsBinary = new Uint8Array(binary);
    for (const stave of staves) {
        for (const lineY of stave.lines) {
            // Remove the line and maybe 1 pixel above/below for thickness
            for (let y = Math.floor(lineY) - 1; y <= Math.ceil(lineY) + 1; y++) {
                if (y >= 0 && y < height) {
                    for (let x = 0; x < width; x++) {
                        symbolsBinary[y * width + x] = 0;
                    }
                }
            }
        }
    }

    // Find connected components (blobs) in symbolsBinary
    const blobs = findBlobs(symbolsBinary, width, height);

    // Filter blobs to find note heads
    const detectedNotes: DetectedNote[] = [];

    for (const stave of staves) {
        const margin = stave.lineSpacing * 3; // Allow for ledger lines
        const staveBlobs = blobs.filter(b => 
            b.minY >= stave.topY - margin && 
            b.maxY <= stave.bottomY + margin
        );

        for (const blob of staveBlobs) {
            const w = blob.maxX - blob.minX + 1;
            const h = blob.maxY - blob.minY + 1;
            const aspectRatio = w / h;
            
            // Heuristic: Note head size
            const expectedSize = stave.lineSpacing;
            
            // Relaxed size constraints
            if (
                h > expectedSize * 0.6 && 
                h < expectedSize * 1.4 &&
                aspectRatio > NOTE_HEAD_ASPECT_RATIO_MIN && 
                aspectRatio < NOTE_HEAD_ASPECT_RATIO_MAX
            ) {
                const centerX = (blob.minX + blob.maxX) / 2;
                const centerY = (blob.minY + blob.maxY) / 2;

                // Determine pitch
                const noteName = mapYToPitch(centerY, stave);
                
                // Determine duration (filled vs empty)
                const fillRatio = blob.pixels / (w * h);
                const isFilled = fillRatio > NOTE_HEAD_FILL_RATIO_THRESHOLD;
                
                const duration: NoteDuration = isFilled ? 'q' : 'h';

                detectedNotes.push({
                    note: noteName,
                    duration: duration,
                    isRest: false,
                    isDotted: false,
                    x: centerX,
                    y: centerY
                });
            }
        }
    }

    // Sort notes
    // Sort by Stave (Y) then by X
    // We can assign each note to a stave index
    const notesWithStaveIndex = detectedNotes.map(n => {
        let staveIndex = -1;
        let minDist = Infinity;
        staves.forEach((s, idx) => {
            const staveCenter = (s.topY + s.bottomY) / 2;
            const dist = Math.abs(n.y - staveCenter);
            if (dist < minDist) {
                minDist = dist;
                staveIndex = idx;
            }
        });
        return { ...n, staveIndex };
    });

    notesWithStaveIndex.sort((a, b) => {
        if (a.staveIndex !== b.staveIndex) return a.staveIndex - b.staveIndex;
        return a.x - b.x;
    });

    // Remove duplicates (spatial filtering)
    const uniqueNotes: DetectedNote[] = [];
    if (notesWithStaveIndex.length > 0) {
        uniqueNotes.push(notesWithStaveIndex[0]);
        for (let i = 1; i < notesWithStaveIndex.length; i++) {
            const prev = uniqueNotes[uniqueNotes.length - 1];
            const curr = notesWithStaveIndex[i];
            
            // If same stave and very close in X (and somewhat close in Y), consider duplicate
            const xDist = Math.abs(curr.x - prev.x);
            const yDist = Math.abs(curr.y - prev.y);
            
            // If xDist is small, it might be a chord or a duplicate
            // If yDist is also small, it's a duplicate
            if (xDist < 5 && yDist < 5) {
                continue; // Duplicate
            }
            uniqueNotes.push(curr);
        }
    }

    return {
        title: "Scanned Sheet (Custom Algo)",
        timeSignature: "4/4",
        keySignature: "C Major",
        notes: uniqueNotes.map(({ x, y, ...n }) => ({
            note: n.note,
            duration: n.duration,
            isRest: n.isRest,
            isDotted: n.isDotted
        }))
    };
}

function detectStaves(binary: Uint8Array, width: number, height: number): Stave[] {
    const rowSums = new Int32Array(height);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (binary[y * width + x]) rowSums[y]++;
        }
    }

    const lineThreshold = width * 0.3; // 30% width
    const lineIndices: number[] = [];
    
    for (let y = 0; y < height; y++) {
        if (rowSums[y] > lineThreshold) {
            lineIndices.push(y);
        }
    }

    const distinctLines: number[] = [];
    if (lineIndices.length > 0) {
        let currentGroup: number[] = [lineIndices[0]];
        for (let i = 1; i < lineIndices.length; i++) {
            if (lineIndices[i] === lineIndices[i - 1] + 1) {
                currentGroup.push(lineIndices[i]);
            } else {
                const avgY = currentGroup.reduce((a, b) => a + b, 0) / currentGroup.length;
                distinctLines.push(avgY);
                currentGroup = [lineIndices[i]];
            }
        }
        if (currentGroup.length > 0) {
            const avgY = currentGroup.reduce((a, b) => a + b, 0) / currentGroup.length;
            distinctLines.push(avgY);
        }
    }

    const staves: Stave[] = [];
    
    // Look for groups of 5 lines
    for (let i = 0; i <= distinctLines.length - 5; i++) {
        const group = distinctLines.slice(i, i + 5);
        const spacings: number[] = [];
        for (let j = 0; j < 4; j++) {
            spacings.push(group[j+1] - group[j]);
        }
        
        const avgSpacing = spacings.reduce((a, b) => a + b, 0) / 4;
        
        // Check if all spacings are within tolerance
        const isConsistent = spacings.every(s => Math.abs(s - avgSpacing) < avgSpacing * 0.6);
        
        if (isConsistent) {
            staves.push({
                topY: group[0],
                bottomY: group[4],
                lines: group,
                lineSpacing: avgSpacing
            });
            i += 4; 
        }
    }

    return staves;
}

function findBlobs(binary: Uint8Array, width: number, height: number): Blob[] {
    const blobs: Blob[] = [];
    const visited = new Uint8Array(width * height);
    const stack: number[] = [];

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = y * width + x;
            if (binary[idx] === 1 && visited[idx] === 0) {
                const blob: Blob = {
                    minX: x, maxX: x, minY: y, maxY: y, pixels: 0, id: blobs.length
                };
                
                stack.push(idx);
                visited[idx] = 1;
                
                while (stack.length > 0) {
                    const currIdx = stack.pop()!;
                    const cx = currIdx % width;
                    const cy = Math.floor(currIdx / width);
                    
                    blob.pixels++;
                    if (cx < blob.minX) blob.minX = cx;
                    if (cx > blob.maxX) blob.maxX = cx;
                    if (cy < blob.minY) blob.minY = cy;
                    if (cy > blob.maxY) blob.maxY = cy;

                    const neighbors = [
                        currIdx - 1, currIdx + 1, 
                        currIdx - width, currIdx + width
                    ];

                    for (const nIdx of neighbors) {
                        if (nIdx >= 0 && nIdx < width * height && visited[nIdx] === 0 && binary[nIdx] === 1) {
                            const nx = nIdx % width;
                            // Prevent wrapping
                            if (Math.abs(nx - cx) > 1) continue;

                            visited[nIdx] = 1;
                            stack.push(nIdx);
                        }
                    }
                }
                
                blobs.push(blob);
            }
        }
    }
    return blobs;
}

function mapYToPitch(y: number, stave: Stave): string {
    const topLineY = stave.lines[0];
    const stepSize = stave.lineSpacing / 2;
    
    // Positive steps = lower pitch (higher Y)
    const stepsFromTop = Math.round((y - topLineY) / stepSize);
    
    // Reference: Top Line (Line 1) is F5 in Treble Clef
    // F5 index = 5*7 + 3 = 38 (C0=0)
    const refIndex = 38; 
    
    const targetIndex = refIndex - stepsFromTop;
    
    const scale = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
    const octave = Math.floor(targetIndex / 7);
    const noteNameIndex = ((targetIndex % 7) + 7) % 7; // Handle negative
    const noteName = scale[noteNameIndex];
    
    return `${noteName}${octave}`;
}
