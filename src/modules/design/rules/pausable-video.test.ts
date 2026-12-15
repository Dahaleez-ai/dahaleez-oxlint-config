import { ruleTester } from "../../../../test/rule-tester.ts"
import { pausableVideo } from "./pausable-video.ts"

const errors = [{ messageId: "pause" }]
ruleTester("tsx").run("pausable-video", pausableVideo, {
  valid: [
    "<section hidden><video autoPlay muted loop/></section>",
    "h.video.attrs({hidden:true, autoplay:true,loop:true})",
    "<video autoPlay loop muted controls/>",
    "<video autoPlay muted/>",
    "<video autoPlay loop={false}/>",
    "<video autoPlay={false} loop/>",
    "<video autoPlay={play} loop/>",
    "<video autoPlay loop={repeat}/>",
    "<video autoPlay loop controls={controls}/>",
    "<video autoPlay loop {...props}/>",
    "<video autoPlay loop ref={player}/>",
    '<video autoPlay loop id="hero"/>',
    "<video autoPlay loop onClick={toggle}/>",
    "<dialog><div><video autoPlay loop/></div></dialog>",
    "<details><video autoPlay loop/></details>",
    '<section role="alertdialog"><video autoPlay loop/></section>',
    "<Preview><video autoPlay loop/></Preview>",
    "{open && <video autoPlay loop/>}",
    "const view = show ? <video autoPlay loop/> : null",
    "<Video autoPlay loop/>",
    "h.video.attrs({autoplay:true,loop:true,controls:true})",
    'h.video.attr("autoplay",true).attr("loop",true).on("click",pause)',
    "h.dialog.children(h.video.attrs({autoplay:true,loop:true}))",
    "h.video.attrs(props)",
    "const h = local; h.video.attrs({autoplay:true,loop:true})",
  ],
  invalid: [
    { code: '<video aria-hidden="true" autoPlay muted loop/>', errors },
    { code: "<video autoPlay loop muted/>", errors },
    { code: "<main><video autoPlay loop controls={false}/></main>", errors },
    { code: "const loop=true; <video autoPlay={true} loop={loop}/>", errors },
    {
      code: 'h.video.attr("autoplay",true).attr("loop",true).attr("muted",true)',
      errors,
    },
    { code: "h.video.props({autoPlay:true,loop:true,controls:false})", errors },
  ],
})
