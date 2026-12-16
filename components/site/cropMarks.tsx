// 판 네 모서리의 재단 표시 (#286). 부모에 position: relative(paper 유틸)가 있어야 한다.
export default function CropMarks() {
  return (
    <>
      <span aria-hidden className="crop tl" />
      <span aria-hidden className="crop tr" />
      <span aria-hidden className="crop bl" />
      <span aria-hidden className="crop br" />
    </>
  )
}
