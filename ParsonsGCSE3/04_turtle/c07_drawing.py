import turtle
screen = turtle.Screen()
screen.setup(400, 400)
pen = turtle.Turtle()
pen.penup()
pen.setposition(-100, 0)
pen.pendown()
for point in range(5):
    pen.forward(200)
    pen.right(144)
turtle.done()

