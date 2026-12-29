#!/usr/bin/env swift
// On-device OCR for printed text or clear blackboard headings. No server, no persistence.
import AppKit
import Foundation
import Vision
import PDFKit
import ImageIO
import UniformTypeIdentifiers

enum BoardError: LocalizedError {
    case invalid, noText, tooMany, selfTest
    var errorDescription: String? {
        switch self {
        case .invalid: return "图片或 PDF 无法读取。请尝试清晰的 JPG、PNG、HEIC 或未加密 PDF。"
        case .noText: return "没有读出文字，请换一张更清晰的图片或在学情页面手动补充。"
        case .tooMany: return "一次最多 12 份文件，每份 PDF 最多 20 页。请先选出课堂相关的页面。"
        case .selfTest: return "没有识别出测试文字。"
        }
    }
}
func recognize(_ handler: VNImageRequestHandler) throws -> String {
    let r = VNRecognizeTextRequest()
    r.recognitionLevel = .accurate
    r.recognitionLanguages = ["zh-Hans", "en-US"]
    r.usesLanguageCorrection = false
    r.customWords = ["正方体展开图","一元一次方程","相似三角形","切线","椭圆","配方","移项","数轴","等差数列"]
    do {try handler.perform([r])}
    catch {
        throw NSError(domain:"LocalBoardOCR",code:1,userInfo:[NSLocalizedDescriptionKey:"本机视觉识别未成功。可改用系统实况文本复制，或直接粘贴已有文字。",NSUnderlyingErrorKey:error])
    }
    let lines = (r.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    return lines.joined(separator:"\n")
}
func extract(_ url: URL) throws -> String {
    if url.pathExtension.lowercased() == "pdf" {
        guard let doc = PDFDocument(url: url), !doc.isLocked, doc.pageCount > 0 else { throw BoardError.invalid }
        if doc.pageCount > 20 { throw BoardError.tooMany }
        var blocks: [String] = []
        for i in 0..<doc.pageCount {
            let part: String = try autoreleasepool {
                guard let page = doc.page(at: i) else {throw BoardError.invalid}
                let embedded = page.string?.trimmingCharacters(in:.whitespacesAndNewlines) ?? ""
                if !embedded.isEmpty {return embedded}
                let t = page.thumbnail(of: NSSize(width: 2050, height: 2650), for: .cropBox)
                guard let cg = t.cgImage(forProposedRect: nil, context: nil, hints: nil) else {throw BoardError.invalid}
                return try recognize(VNImageRequestHandler(cgImage:cg,options:[:]))
            }
            if !part.isEmpty {blocks.append("第 \(i+1) 页\n"+part)}
        }
        return blocks.joined(separator:"\n\n")
    }
    guard let src=CGImageSourceCreateWithURL(url as CFURL,nil) else {throw BoardError.invalid}
    let opts = [kCGImageSourceCreateThumbnailFromImageAlways:true,kCGImageSourceCreateThumbnailWithTransform:true,kCGImageSourceThumbnailMaxPixelSize:3600] as CFDictionary
    guard let cg=CGImageSourceCreateThumbnailAtIndex(src,0,opts) else {throw BoardError.invalid}
    return try recognize(VNImageRequestHandler(cgImage:cg,options:[:]))
}
func results(_ urls:[URL]) throws -> String{
    if urls.count>12 {throw BoardError.tooMany}
    var blocks:[String]=[]
    for (i,url) in urls.enumerated(){
        let text=try extract(url)
        if !text.isEmpty {blocks.append((urls.count>1 ? "资料 \(i+1)\n":"")+text)}
    }
    guard !blocks.isEmpty else {throw BoardError.noText}
    return blocks.joined(separator:"\n\n")
}
func selfTest() throws {
    // Typeset an exact test fixture in memory, then run the same Vision request used on a photo.
    let w=1400,h=360
    guard let g=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:0,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue) else {throw BoardError.invalid}
    g.setFillColor(gray:1,alpha:1)
    g.fill(CGRect(x:0,y:0,width:w,height:h))
    let font=CTFontCreateWithName("PingFangSC-Regular" as CFString,68,nil)
    let a=NSAttributedString(string:"一元一次方程  2x + 6 = 18",attributes:[.font:font,.foregroundColor:CGColor(gray:0,alpha:1)])
    g.textPosition=CGPoint(x:60,y:136)
    CTLineDraw(CTLineCreateWithAttributedString(a),g)
    guard let img=g.makeImage() else {throw BoardError.invalid}
    let text=try recognize(VNImageRequestHandler(cgImage:img,options:[:]))
    print("离线识别测试 · "+text)
    guard text.contains("方程"),text.contains("18") else {throw BoardError.selfTest}
}
if CommandLine.arguments.count>1 {
    do {
        let args=Array(CommandLine.arguments.dropFirst())
        if args==["--self-test"] {try selfTest()}
        else {print(try results(args.map{ URL(fileURLWithPath:$0) }))}
    }catch{FileHandle.standardError.write(Data((String(describing:error as NSError)+" "+error.localizedDescription+"\n").utf8));exit(1)}
}else{
    let app=NSApplication.shared
    app.setActivationPolicy(.accessory)
    app.activate(ignoringOtherApps:true)
    let panel=NSOpenPanel()
    panel.title="选取板书、讲义或试卷"
    panel.message="只在本机识别。请先遮住身份信息，单次最多选 12 份资料。"
    panel.allowedContentTypes=[.image,.pdf]
    panel.allowsMultipleSelection=true
    if panel.runModal() == .OK {
        do {
            let text=try results(panel.urls)
            let alert=NSAlert()
            alert.messageText="核对板书文字"
            alert.informativeText="请核对公式、分数和手写符号。复制后到「本次课 → 添加板书」粘贴到文字框，再点「整理文字」。"
            let scroll=NSScrollView(frame:NSRect(x:0,y:0,width:495,height:305))
            scroll.hasVerticalScroller=true;scroll.borderType = .bezelBorder
            let view=NSTextView(frame:scroll.contentView.bounds)
            view.isRichText=false;view.font=NSFont.systemFont(ofSize:15)
            view.isVerticallyResizable=true;view.isHorizontallyResizable=false
            view.textContainer?.widthTracksTextView=true
            view.autoresizingMask = [.width]
            view.string=text
            scroll.documentView=view
            alert.accessoryView=scroll
            alert.addButton(withTitle:"复制文字")
            alert.addButton(withTitle:"关闭")
            if alert.runModal() == .alertFirstButtonReturn {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(view.string,forType:.string)
            }
        } catch {
            let alert=NSAlert(error:error);alert.runModal()
        }
    }
}
