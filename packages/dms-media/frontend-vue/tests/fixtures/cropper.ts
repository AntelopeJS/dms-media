import { defineComponent, h } from "vue";

const skip = () => undefined;

/** The cropper library's components without a DOM: their props and listeners, and calls that do nothing. */
const cropperStub = (name: string) =>
  defineComponent({
    name,
    inheritAttrs: false,
    setup(_, { attrs, expose }) {
      expose({ rotate: skip, refresh: skip, setCoordinates: skip });
      return () => h(name, attrs);
    },
  });

export const Cropper = cropperStub("Cropper");
export const Preview = cropperStub("Preview");
