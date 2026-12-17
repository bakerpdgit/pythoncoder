# Sales bar chart
import turtle
sales = [40, 90, 65, 120, 105]
pen = turtle.Turtle()
pen.penup()
pen.setposition(-125, -60)
pen.pendown()
# Draw one bar
def bar(height):
    pen.begin_fill()
    pen.left(90)
    pen.forward(height)
    pen.right(90)
    pen.forward(40)
    pen.right(90)
    pen.forward(height)
    pen.left(90)
    pen.end_fill()
# Draw the chart
for value in sales:
    if value >= 100:
        pen.fillcolor("green")
    else:
        pen.fillcolor("orange")
    bar(value)
    pen.forward(10)
turtle.done()

