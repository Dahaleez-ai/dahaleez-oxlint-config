import { ruleTester } from "../../../../test/rule-tester.ts"
import { mutedAutoplay } from "./muted-autoplay.ts"

const errors = [{ messageId: "mute" }]
ruleTester("tsx").run("muted-autoplay", mutedAutoplay, {
  valid: [
    "<video/>",
    "<video autoPlay muted/>",
    "<video autoPlay controls muted={false}/>",
    "<video autoPlay={false}/>",
    "<video autoPlay={play}/>",
    "<video autoPlay controls={available}/>",
    "<video autoPlay muted={muted}/>",
    "<video autoPlay {...props}/>",
    "<Video autoPlay/>",
    "<audio autoPlay/>",
    'h.video.attr("autoplay", true).attr("muted", true)',
    "h.video.attrs({autoplay:true, controls:true})",
    "h.video.attrs({autoplay:enabled})",
    'h.video.attr("autoplay",true).attr(key,value)',
    'const h = local; h.video.attr("autoplay",true)',
  ],
  invalid: [
    { code: 'h.video.attr("autoplay","")', errors },
    { code: "<video autoPlay/>", errors },
    { code: "<video autoPlay muted={false} controls={false}/>", errors },
    {
      code: "const enabled=true; <video autoPlay={enabled} muted={null}/>",
      errors,
    },
    {
      code: "const props={autoPlay:true, muted:false}; <video {...props}/>",
      errors,
    },
    { code: 'h.video.attr("autoplay",true)', errors },
    {
      code: "h.video.props({autoPlay:true,controls:false,muted:false})",
      errors,
    },
  ],
})
