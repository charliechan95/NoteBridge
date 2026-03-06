import React from 'react';
import { SavedSheet } from '../lib/storage';
import { FileMusic, Trash2, Calendar, Download } from 'lucide-react';
import { cn } from '../lib/utils';
import { exportToPDF } from '../lib/pdf';

interface SavedSheetsListProps {
  sheets: SavedSheet[];
  onLoad: (sheet: SavedSheet) => void;
  onDelete: (id: string) => void;
  currentSheetId?: string;
}

const SavedSheetsList: React.FC<SavedSheetsListProps> = ({ 
  sheets, 
  onLoad, 
  onDelete,
  currentSheetId 
}) => {
  if (sheets.length === 0) {
    return (
      <div className="text-center py-8 bg-white rounded-xl border border-gray-200 border-dashed">
        <FileMusic className="w-10 h-10 text-gray-300 mx-auto mb-2" />
        <p className="text-gray-500 text-sm">No saved sheets yet.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-gray-100 bg-gray-50">
        <h3 className="font-semibold text-gray-800">Saved Sheets</h3>
      </div>
      <div className="divide-y divide-gray-100 max-h-80 overflow-y-auto">
        {sheets.map((sheet) => (
          <div 
            key={sheet.id}
            className={cn(
              "p-4 flex items-center justify-between hover:bg-gray-50 transition-colors group",
              currentSheetId === sheet.id ? "bg-indigo-50 hover:bg-indigo-50" : ""
            )}
          >
            <div 
              className="flex-1 cursor-pointer"
              onClick={() => onLoad(sheet)}
            >
              <div className="flex items-center space-x-3">
                <div className={cn(
                  "p-2 rounded-lg",
                  currentSheetId === sheet.id ? "bg-indigo-100 text-indigo-600" : "bg-gray-100 text-gray-500"
                )}>
                  <FileMusic className="w-4 h-4" />
                </div>
                <div>
                  <h4 className={cn(
                    "text-sm font-medium",
                    currentSheetId === sheet.id ? "text-indigo-900" : "text-gray-900"
                  )}>
                    {sheet.title}
                  </h4>
                  <div className="flex items-center text-xs text-gray-500 mt-0.5">
                    <Calendar className="w-3 h-3 mr-1" />
                    {new Date(sheet.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  exportToPDF(sheet.title, sheet.notes, sheet.timeSignature, sheet.keySignature);
                }}
                className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                title="Download PDF"
              >
                <Download className="w-4 h-4" />
              </button>
              
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(sheet.id);
                }}
                className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                title="Delete sheet"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SavedSheetsList;
