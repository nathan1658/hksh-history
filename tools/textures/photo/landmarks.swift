import Vision
import AppKit
// prints pupils, nose base and mouth middle of each tile of a 4x4 sheet, as shares of the tile, y down
var out:[String:[[Double]]]=[:]
for path in CommandLine.arguments.dropFirst(){
 let img=NSImage(contentsOfFile:path)!;var r=CGRect(origin:.zero,size:img.size);let cg=img.cgImage(forProposedRect:&r,context:nil,hints:nil)!
 let W=cg.width,t=W/4;var rows:[[Double]]=[]
 for j in 0..<4{for i in 0..<4{
  // the crop is tight, so the tile gets a wide grey margin to be recognised as a head
  let pad=t/2,S=t+pad*2,c=CGContext(data:nil,width:S,height:S,bitsPerComponent:8,bytesPerRow:0,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
  c.setFillColor(CGColor(gray:0.6,alpha:1));c.fill(CGRect(x:0,y:0,width:S,height:S));c.draw(cg.cropping(to:CGRect(x:i*t,y:j*t,width:t,height:t))!,in:CGRect(x:pad,y:pad,width:t,height:t))
  let q=VNDetectFaceLandmarksRequest();try! VNImageRequestHandler(cgImage:c.makeImage()!).perform([q])
  guard let f=q.results?.first,let l=f.landmarks else{rows.append([]);continue}
  func mid(_ g:VNFaceLandmarkRegion2D?)->[Double]{let p=g!.pointsInImage(imageSize:CGSize(width:S,height:S));let x=p.map{Double($0.x)}.reduce(0,+)/Double(p.count),y=p.map{Double($0.y)}.reduce(0,+)/Double(p.count);return [(x-Double(pad))/Double(t),1-(y-Double(pad))/Double(t)]}
  let nose=l.nose!.pointsInImage(imageSize:CGSize(width:S,height:S)).map{Double($0.y)}.min()!
  rows.append(mid(l.leftPupil ?? l.leftEye)+mid(l.rightPupil ?? l.rightEye)+[1-(nose-Double(pad))/Double(t)]+mid(l.innerLips ?? l.outerLips)+mid(l.leftEyebrow)+mid(l.rightEyebrow))
 }}
 out[URL(fileURLWithPath:path).deletingPathExtension().lastPathComponent]=rows.map{$0.map{($0*10000).rounded()/10000}}
}
print(String(data:try! JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),encoding:.utf8)!)
